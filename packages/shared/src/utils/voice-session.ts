import type { VoiceCredentials } from '../types/contact';

// Browsers and Node both have these; this package is compiled without the types of either.
declare function setTimeout(run: () => void, ms: number): unknown;
declare function clearTimeout(timer: unknown): void;

type Listener = (...args: never[]) => void;

/** The parts of the Agora Web SDK that a call uses. Each app loads the SDK itself and passes it in. */
export interface VoiceTrack {
  close(): void;
  setMuted(muted: boolean): Promise<void>;
  on(event: string, listener: Listener): void;
}
export interface VoiceClient<T extends VoiceTrack> {
  on(event: string, listener: Listener): void;
  join(appId: string, channel: string, token: string, uid: number): Promise<unknown>;
  publish(track: T): Promise<void>;
  unpublish(track: T): Promise<void>;
  subscribe(user: unknown, mediaType: 'audio'): Promise<{ play(): void }>;
  leave(): Promise<void>;
}
export interface VoiceSdk<T extends VoiceTrack> {
  setLogLevel(level: number): void;
  createMicrophoneAudioTrack(config: { encoderConfig: 'speech_standard' }): Promise<T>;
  createClient(config: { mode: 'rtc'; codec: 'vp8' }): VoiceClient<T>;
  onAutoplayFailed?: () => void;
}

/**
 * waiting: connected, but the other person has not joined yet.
 * away: the other person dropped off or reloaded the page, and can still come back.
 * reconnecting: this side lost its connection.
 */
export type VoiceState = 'waiting' | 'talking' | 'away' | 'reconnecting';

export type VoiceEnd =
  | {
      reason:
        | 'hung-up'
        | 'they-hung-up'
        | 'no-answer'
        | 'they-left'
        | 'time-limit'
        | 'microphone-lost'
        | 'disconnected';
    }
  | { reason: 'failed'; error: unknown };

export type VoiceProblem =
  | 'microphone-blocked'
  | 'microphone-missing'
  | 'microphone-busy'
  | 'unsupported'
  | 'refused'
  | 'connection';

export interface VoiceSessionOptions<T extends VoiceTrack> {
  loadSdk: () => Promise<VoiceSdk<T>>;
  /** Asked for only once the microphone works, so nobody is called by, or answers with, a dead one. */
  getCredentials: () => Promise<VoiceCredentials>;
  /** Agora reports a reloaded page as leaving, exactly like hanging up. This tells them apart. */
  theyHungUp: () => Promise<boolean>;
  onState: (state: VoiceState) => void;
  /** Fires once, however the call ends. The microphone is off by then. */
  onEnd: (end: VoiceEnd) => void;
  /** The browser holds the sound back until the person taps the page. */
  onSoundBlocked: () => void;
}

export interface VoiceSession {
  /** Turns the microphone off at once. Leaves the call after `first`, but waits 3 seconds at most. */
  hangUp: (first?: Promise<unknown>) => void;
  /** Rejects if the microphone could not be changed, so that nobody is shown as muted while live. */
  setMuted: (muted: boolean) => Promise<void>;
  /** How long to wait for the other person to join for the first time (a time in milliseconds). */
  waitUntil: (time: number) => void;
}

/** Joining normally takes a second or two; the SDK itself would keep trying without end. */
const CONNECT_LIMIT_MS = 30_000;
/** How long a dropped person, or this side's own lost connection, may take to come back. */
export const VOICE_AWAY_LIMIT_MS = 120_000;
const SUBSCRIBE_ATTEMPTS = 3;

class VoiceConnectionError extends Error {}

const ignore = () => undefined;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function within<R>(ms: number, work: Promise<R>): Promise<R> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new VoiceConnectionError('Timed out')), ms);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** One side of a two-person voice call. Returns at once; the callbacks report what happens. */
export function startVoiceSession<T extends VoiceTrack>(
  options: VoiceSessionOptions<T>,
): VoiceSession {
  let mic: T | undefined;
  let published: T | undefined;
  let publishing: Promise<void> = Promise.resolve();
  let voiceTurn = 0;
  let client: VoiceClient<T> | undefined;
  let state: VoiceState | undefined;
  let timer: unknown;
  let answerBy: number | undefined;
  let muted = false;
  let inChannel = false;
  let joined = false;
  let online = true;
  let peerHere = false;
  let peerSeen = false;
  let over = false;

  const end = (result: VoiceEnd, first?: Promise<unknown>) => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    mic?.close();
    const leave = () => void client?.leave().catch(ignore);
    if (first) within(3000, first).then(leave, leave);
    else leave();
    options.onEnd(result);
  };

  /** Works out the state, reports a change, and limits how long the call may go on without both people. */
  const update = () => {
    if (over || !joined) return;
    const next = !online ? 'reconnecting' : peerHere ? 'talking' : peerSeen ? 'away' : 'waiting';
    if (next === state && next !== 'waiting') return;
    clearTimeout(timer);
    if (next === 'waiting') {
      answerBy ??= Date.now() + VOICE_AWAY_LIMIT_MS;
      timer = setTimeout(() => end({ reason: 'no-answer' }), Math.max(0, answerBy - Date.now()));
    } else if (next !== 'talking') {
      const reason = next === 'away' ? 'they-left' : 'disconnected';
      timer = setTimeout(() => end({ reason }), VOICE_AWAY_LIMIT_MS);
    }
    if (next === state) return;
    state = next;
    options.onState(next);
  };

  /** Sends the current microphone, in place of an earlier one. One at a time, so that no change is missed. */
  const sendMic = () =>
    (publishing = publishing.then(async () => {
      const track = mic;
      if (over || !inChannel || !track || track === published) return;
      if (published) await client!.unpublish(published);
      await client!.publish(track);
      published = track;
    }));

  const openMic = async (sdk: VoiceSdk<T>): Promise<void> => {
    const track = await sdk.createMicrophoneAudioTrack({ encoderConfig: 'speech_standard' });
    if (over) return track.close();
    if (muted) await track.setMuted(true);
    const previous = mic;
    mic = track;
    // A headset was unplugged or the permission was taken away: go on with another microphone, if any.
    track.on('track-ended', () => {
      if (!over && mic === track) openMic(sdk).catch(() => end({ reason: 'microphone-lost' }));
    });
    if (!previous) return;
    await sendMic();
    previous.close();
  };

  const listen = (rtc: VoiceClient<T>) => {
    rtc.on('user-joined', () => {
      peerHere = peerSeen = true;
      update();
    });
    rtc.on('user-left', async (_user: unknown, reason: string) => {
      peerHere = false;
      const hungUp =
        reason === 'Quit' && (await within(3000, options.theyHungUp()).catch(() => false));
      if (hungUp && !peerHere) end({ reason: 'they-hung-up' });
      else update();
    });
    rtc.on('user-published', async (user: unknown, mediaType: string) => {
      if (mediaType !== 'audio') return;
      const turn = ++voiceTurn;
      for (let attempt = 1; ; attempt++) {
        try {
          return (await rtc.subscribe(user, 'audio')).play();
        } catch (error) {
          if (over || !peerHere || turn !== voiceTurn) return;
          // Both would see "Connected" and hear nothing.
          if (attempt === SUBSCRIBE_ATTEMPTS) return end({ reason: 'failed', error });
          await wait(1000);
        }
      }
    });
    // They muted. Unmuting publishes again, so there is nothing to hear or to retry until then.
    rtc.on('user-unpublished', (_user: unknown, mediaType: string) => {
      if (mediaType === 'audio') voiceTurn++;
    });
    rtc.on('connection-state-change', (current: string, _previous: string, reason?: string) => {
      if (!joined) return; // until then, a failure rejects join()
      if (current === 'DISCONNECTED')
        return end({ reason: reason === 'TOKEN_EXPIRE' ? 'time-limit' : 'disconnected' });
      online = current === 'CONNECTED';
      update();
    });
    rtc.on('token-privilege-did-expire', () => end({ reason: 'time-limit' }));
  };

  const run = async () => {
    const sdk = await options.loadSdk().catch(() => {
      throw new VoiceConnectionError('The call software did not load');
    });
    if (over) return;
    sdk.setLogLevel(3);
    sdk.onAutoplayFailed = () => {
      if (!over) options.onSoundBlocked();
    };
    await openMic(sdk);
    if (over) return;
    const { appId, channel, token, uid } = await options.getCredentials();
    if (over) return;
    const rtc = sdk.createClient({ mode: 'rtc', codec: 'vp8' });
    client = rtc;
    listen(rtc);
    await within(
      CONNECT_LIMIT_MS,
      rtc.join(appId, channel, token, uid).then(() => {
        inChannel = true;
        return sendMic();
      }),
    );
    joined = true;
    update();
  };
  run().catch((error: unknown) => end({ reason: 'failed', error }));

  return {
    hangUp: (first) => end({ reason: 'hung-up' }, first),
    setMuted: async (value) => {
      await mic?.setMuted(value);
      muted = value;
    },
    waitUntil: (time) => {
      answerBy = time;
      update();
    },
  };
}

/** What went wrong with the call itself; null for any other error, such as an answer from our API. */
export function voiceProblem(error: unknown): VoiceProblem | null {
  if (error instanceof VoiceConnectionError) return 'connection';
  const { name, code, message } = (error ?? {}) as {
    name?: string;
    code?: string;
    message?: string;
  };
  if (name !== 'AgoraRTCException') return null;
  switch (code) {
    case 'PERMISSION_DENIED':
      return 'microphone-blocked';
    case 'DEVICE_NOT_FOUND':
      return 'microphone-missing';
    case 'NOT_READABLE':
      return 'microphone-busy';
    case 'NOT_SUPPORTED':
    case 'WEB_SECURITY_RESTRICT':
      return 'unsupported';
  }
  // Wrong keys look like a failed connection, except for the text that Agora's server adds.
  return /vendor key|dynamic key|authorized|invalid token/i.test(message ?? '')
    ? 'refused'
    : 'connection';
}
