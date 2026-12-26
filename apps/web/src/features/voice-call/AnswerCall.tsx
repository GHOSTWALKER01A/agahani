'use client';

import { useEffect, useRef, useState } from 'react';
import type { IMicrophoneAudioTrack } from 'agora-rtc-sdk-ng';
import {
  startVoiceSession,
  voiceProblem,
  type PublicVoiceCall,
  type VoiceCredentials,
  type VoiceEnd,
  type VoiceSession,
  type VoiceState,
} from '@agahani/shared';
import { useLocale, type BiText } from '@/core/i18n/locale-provider';

type Step = 'loading' | 'not-loaded' | 'ringing' | 'joining' | VoiceState | 'ended' | 'closed';

const REQUEST_LIMIT_MS = 15_000;

class CallLinkClosed extends Error {}

const TEXT = {
  closed: {
    en: 'This call has ended or the link has expired. Agahani can call you again.',
    hi: 'यह कॉल समाप्त हो चुका है या लिंक की समय सीमा बीत गई है। Agahani आपको फिर कॉल कर सकता है।',
  },
  offline: {
    en: 'Could not connect. Check your internet and try again.',
    hi: 'कॉल नहीं जुड़ सका। अपना इंटरनेट जांचें और फिर कोशिश करें।',
  },
  dropped: {
    en: 'The call was cut off. Tap the button to go back to it.',
    hi: 'कॉल बीच में कट गया। वापस जुड़ने के लिए बटन दबाएं।',
  },
  microphone: {
    en: 'Allow the microphone for this page, then tap the button again.',
    hi: 'इस पेज के लिए माइक की अनुमति दें, फिर दोबारा बटन दबाएं।',
  },
  microphoneBusy: {
    en: 'Another app is using the microphone. Close it, then tap the button again.',
    hi: 'कोई दूसरा ऐप माइक का उपयोग कर रहा है। उसे बंद करें, फिर दोबारा बटन दबाएं।',
  },
  browser: {
    en: 'This browser cannot make calls. Open the link in Chrome or Safari.',
    hi: 'इस ब्राउज़र में कॉल नहीं हो सकता। लिंक को Chrome या Safari में खोलें।',
  },
} satisfies Record<string, BiText>;

async function callApi<T>(token: string, method: 'GET' | 'POST'): Promise<T> {
  const res = await fetch(`/backend/public/call/${encodeURIComponent(token)}`, {
    method,
    signal: AbortSignal.timeout(REQUEST_LIMIT_MS),
  });
  if (res.status === 404 || res.status === 410) throw new CallLinkClosed();
  if (!res.ok) throw new Error(`Call request failed (${res.status})`);
  return res.json() as Promise<T>;
}

const loadSdk = async () => (await import('agora-rtc-sdk-ng')).default;

function explain(error: unknown): BiText {
  switch (voiceProblem(error)) {
    case 'microphone-blocked':
    case 'microphone-missing':
      return TEXT.microphone;
    case 'microphone-busy':
      return TEXT.microphoneBusy;
    case 'unsupported':
      return TEXT.browser;
    default:
      return TEXT.offline;
  }
}

/** Keeps the phone's screen on: once it locks, a phone may cut the page off from its microphone. */
function useScreenOn(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let current = true;
    let lock: WakeLockSentinel | undefined;
    // The browser drops the lock whenever the page is hidden, so ask again when it comes back.
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (granted) => {
          if (current) lock = granted;
          else void granted.release();
        },
        () => undefined, // for example, in battery saver mode
      );
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      current = false;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, [active]);
}

/** The page a farmer or customer opens from the call link, to talk to Agahani in the browser. */
export function AnswerCall({ token }: { token: string }) {
  const { t } = useLocale();
  const [step, setStep] = useState<Step>('loading');
  const [attempt, setAttempt] = useState(0);
  const [call, setCall] = useState<PublicVoiceCall | null>(null);
  const [problem, setProblem] = useState<BiText | null>(null);
  const [muted, setMuted] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const session = useRef<VoiceSession | null>(null);

  const live =
    step === 'waiting' || step === 'talking' || step === 'away' || step === 'reconnecting';
  useScreenOn(live);

  useEffect(() => {
    let current = true;
    callApi<PublicVoiceCall>(token, 'GET').then(
      (info) => {
        if (!current) return;
        setCall(info);
        setStep('ringing');
        void loadSdk().catch(() => undefined); // so that answering is quick, also on a slow network
      },
      (err: unknown) => {
        if (!current) return;
        const closed = err instanceof CallLinkClosed;
        setProblem(closed ? TEXT.closed : TEXT.offline);
        setStep(closed ? 'closed' : 'not-loaded');
      },
    );
    return () => {
      current = false;
    };
  }, [token, attempt]);

  // Leaving the page without hanging up: the call stays open, so the link still leads back to it.
  useEffect(() => () => session.current?.hangUp(), [token]);

  function onEnd(end: VoiceEnd, joined: boolean) {
    switch (end.reason) {
      case 'hung-up':
      case 'they-hung-up':
      case 'time-limit':
        return setStep('ended');
      case 'no-answer':
      case 'they-left':
        setProblem(TEXT.closed);
        return setStep('closed');
      case 'failed':
        if (end.error instanceof CallLinkClosed) {
          setProblem(TEXT.closed);
          return setStep('closed');
        }
        setProblem(explain(end.error));
        return setStep('ringing');
      default:
        setProblem(joined ? TEXT.dropped : TEXT.offline);
        return setStep('ringing');
    }
  }

  /** Must run from a tap: browsers ask for the microphone and play sound only after one. */
  function answer() {
    setProblem(null);
    setMuted(false);
    setSoundBlocked(false);
    setStep('joining');
    let joined = false;
    session.current = startVoiceSession<IMicrophoneAudioTrack>({
      loadSdk,
      getCredentials: () => callApi<VoiceCredentials>(token, 'POST'),
      // Staff cannot return to a call whose page they left.
      theyHungUp: () => Promise.resolve(true),
      onState: (state) => {
        if (!joined) setCall((info) => info && { ...info, answered: true });
        joined = true;
        setStep(state);
      },
      onEnd: (end) => onEnd(end, joined),
      onSoundBlocked: () => setSoundBlocked(true),
    });
  }

  function hangUp() {
    // First tell the server, so that the other side knows this is not a dropped connection.
    const told = fetch(`/backend/public/call/${encodeURIComponent(token)}/end`, {
      method: 'POST',
      keepalive: true,
    });
    session.current?.hangUp(told);
  }

  function toggleMute() {
    session.current?.setMuted(!muted).then(
      () => setMuted(!muted),
      () => undefined, // the button keeps showing what is true
    );
  }

  const caller = call?.callerName;
  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-2xl border border-ink-200 bg-white p-6 text-center shadow-sm">
        <h1 className="font-display text-2xl text-neel-900">
          {call
            ? t(`${caller} from Agahani`, `Agahani से ${caller}`)
            : t('Call from Agahani', 'Agahani का कॉल')}
        </h1>

        <p role="status" className="mt-2 text-ink-700 empty:hidden">
          {step === 'loading' && t('Opening the call…', 'कॉल खुल रहा है…')}
          {step === 'ringing' &&
            (call?.answered
              ? t(`Your call with ${caller} is still open.`, `${caller} के साथ आपका कॉल अभी खुला है।`)
              : t(
                  `Namaste ${call?.calleeName}. Tap Answer to talk. The call uses your internet.`,
                  `नमस्ते ${call?.calleeName} जी। बात करने के लिए कॉल उठाएं। कॉल आपके इंटरनेट से चलेगा।`,
                ))}
          {step === 'joining' &&
            t(
              'Connecting… Allow the microphone if asked.',
              'कॉल जुड़ रहा है… पूछे जाने पर माइक की अनुमति दें।',
            )}
          {step === 'talking' && t('Connected. You can talk now.', 'कॉल जुड़ गया है। अब बात करें।')}
          {step === 'waiting' &&
            t(`Waiting for ${caller} to join…`, `${caller} के जुड़ने की प्रतीक्षा है…`)}
          {step === 'away' &&
            t(
              `${caller} was cut off. Waiting for them to come back…`,
              `${caller} का कॉल कट गया। उनके वापस जुड़ने की प्रतीक्षा है…`,
            )}
          {step === 'reconnecting' &&
            t(
              'Your internet dropped. Connecting again…',
              'आपका इंटरनेट कट गया। फिर से जोड़ा जा रहा है…',
            )}
          {step === 'ended' && t('The call has ended. Thank you.', 'कॉल समाप्त हुआ। धन्यवाद।')}
        </p>

        {problem && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-sindoor-600/30 bg-sindoor-50 p-3 text-sm text-sindoor-700"
          >
            {t(problem.en, problem.hi)}
          </p>
        )}

        {step === 'not-loaded' && (
          <button
            type="button"
            onClick={() => {
              setProblem(null);
              setStep('loading');
              setAttempt((n) => n + 1);
            }}
            className="btn-press mt-6 w-full rounded-lg bg-neel-900 px-4 py-4 text-lg font-semibold text-white hover:bg-neel-800"
          >
            {t('Try again', 'फिर कोशिश करें')}
          </button>
        )}
        {(step === 'ringing' || step === 'joining') && (
          <button
            type="button"
            onClick={answer}
            disabled={step === 'joining'}
            className="btn-press mt-6 w-full rounded-lg bg-dhaan-700 px-4 py-4 text-lg font-semibold text-white hover:bg-dhaan-600 disabled:opacity-60"
          >
            {call?.answered ? t('Return to the call', 'कॉल पर वापस जाएं') : t('Answer', 'कॉल उठाएं')}
          </button>
        )}
        {live && soundBlocked && (
          <button
            type="button"
            onClick={() => setSoundBlocked(false)}
            className="btn-press mt-6 w-full rounded-lg bg-haldi-500 px-4 py-4 text-lg font-semibold text-neel-950"
          >
            {t('Tap to turn on the sound', 'आवाज़ चालू करने के लिए दबाएं')}
          </button>
        )}
        {live && (
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={toggleMute}
              aria-pressed={muted}
              className="btn-press rounded-lg border border-ink-300 px-4 py-4 font-semibold text-ink-900"
            >
              {muted ? t('Unmute', 'माइक चालू करें') : t('Mute', 'माइक बंद करें')}
            </button>
            <button
              type="button"
              onClick={hangUp}
              className="btn-press rounded-lg bg-sindoor-600 px-4 py-4 font-semibold text-white hover:bg-sindoor-700"
            >
              {t('End call', 'कॉल काटें')}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
