'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink, Mic, MicOff, Phone, PhoneOff, Send, Volume2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  deviceMessageLink,
  MESSAGE_CHANNELS,
  type ContactOptions,
  type MessageChannel,
  type VoiceCallInvite,
  type VoiceCallStarted,
  type VoiceState,
} from '@agahani/shared';
import { describeError } from '@/core/api/client';
import { writes } from '@/core/api/invalidation';
import { useApiMutation } from '@/core/api/queries';
import { Button, buttonClasses } from '@/shared/components/ui/button';
import { PanelSkeleton } from '@/shared/components/ui/skeletons';
import { contactQueries } from '../api/contact.queries';
import { startVoiceCall, type VoiceCallHandle } from '../lib/voice-call';
import { CHANNEL_LABEL, ChannelPicker } from './channel-picker';
import type { ContactTarget } from './contact-provider';
import { RecentContact } from './recent-contact';

type Phase =
  | { step: 'ready' }
  | { step: 'connecting' }
  | { step: 'live'; state: VoiceState; call: VoiceCallStarted }
  | { step: 'over'; message: string };

/** The call card in the corner. It is not a dialog, so the dashboard stays usable during the call. */
export function CallPanel({
  target,
  onActiveChange,
  onClose,
}: {
  target: ContactTarget;
  onActiveChange: (active: boolean) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: options, error } = useQuery(contactQueries.options(target));
  const [picked, setPicked] = useState<MessageChannel | null>(null);
  const [phase, setPhase] = useState<Phase>({ step: 'ready' });
  const [talkingSince, setTalkingSince] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [opener] = useState(() => document.activeElement);
  const handle = useRef<VoiceCallHandle | null>(null);
  const panel = useRef<HTMLElement>(null);
  const inviteBy = picked ?? options?.preferredChannel ?? 'SMS';
  const active = phase.step === 'connecting' || phase.step === 'live';

  const invite = useApiMutation(
    (channel: MessageChannel) => {
      if (!handle.current) throw new Error('The call has ended. Start a new one.');
      return handle.current.invite(channel);
    },
    { invalidate: writes.contact() },
  );

  // It opens far from the button that opened it: take the keyboard there, and back again at the end.
  useEffect(() => {
    panel.current?.focus();
    return () => {
      const focusLost = document.activeElement === document.body;
      if (focusLost && opener instanceof HTMLElement) opener.focus();
    };
  }, [opener]);

  // Leaving the dashboard (signing out) must not leave the microphone on.
  useEffect(() => () => handle.current?.hangUp(), []);

  useEffect(() => {
    if (!active) return;
    // Added before Agora's own listener, which hangs up here unless the browser is about to ask.
    const ask = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'You are on a call.';
    };
    const leave = () => handle.current?.endOnServer();
    window.addEventListener('beforeunload', ask);
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('beforeunload', ask);
      window.removeEventListener('pagehide', leave);
    };
  }, [active]);

  const start = () => {
    setPhase({ step: 'connecting' });
    setTalkingSince(null);
    setMuted(false);
    setSoundBlocked(false);
    invite.reset();
    onActiveChange(true);
    let connected = false;
    handle.current = startVoiceCall({ party: target.party, id: target.id, inviteBy }, target.name, {
      state: (state, call) => {
        setPhase({ step: 'live', state, call });
        if (state === 'talking') setTalkingSince((since) => since ?? Date.now());
        if (!connected) invite.mutate(inviteBy);
        connected = true;
      },
      ended: (message) => {
        setPhase({ step: 'over', message });
        onActiveChange(false);
        // This call is now part of the recent contact, answered or not.
        void queryClient.invalidateQueries(contactQueries.options(target));
      },
      soundBlocked: () => setSoundBlocked(true),
    });
  };

  const toggleMute = () =>
    handle.current?.setMuted(!muted).then(
      () => setMuted(!muted),
      () => toast.error(`Could not ${muted ? 'unmute' : 'mute'} the microphone`),
    );

  return (
    <section
      ref={panel}
      tabIndex={-1}
      aria-label={`Call with ${target.name}`}
      className="fixed inset-x-3 bottom-3 z-40 rounded-lg border border-ink-200 bg-white shadow-[0_12px_40px_rgb(20_29_59/0.22)] outline-none sm:right-5 sm:bottom-5 sm:left-auto sm:w-96"
    >
      <header className="flex items-start justify-between gap-3 border-b border-ink-100 px-5 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-semibold text-ink-900">Call {target.name}</h2>
          {options?.phone && <p className="text-sm text-ink-500">+91 {options.phone}</p>}
        </div>
        {!active && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900"
            aria-label="Close call panel"
          >
            <X className="size-5" />
          </button>
        )}
      </header>

      <div className="space-y-4 px-5 py-4">
        <div role="status" className="text-sm text-ink-700 empty:hidden">
          {phase.step === 'connecting' && 'Connecting you first. Allow the microphone if asked…'}
          {phase.step === 'live' &&
            describeState(phase.state, target.name, {
              sending: invite.isPending,
              result: invite.data,
              by: invite.variables ?? inviteBy,
            })}
          {phase.step === 'over' && phase.message}
        </div>

        {active ? (
          <>
            {talkingSince && <CallTimer since={talkingSince} />}
            {soundBlocked && (
              <Button variant="accent" onClick={() => setSoundBlocked(false)}>
                <Volume2 className="size-4" aria-hidden /> Click to hear {target.name}
              </Button>
            )}
            {phase.step === 'live' && phase.state === 'waiting' && options && (
              <InviteLinks
                call={phase.call}
                options={options}
                text={invite.data?.text}
                first={inviteBy}
                sending={invite.isPending}
                onSend={invite.mutate}
              />
            )}
            <div className="flex gap-2">
              {phase.step === 'live' && (
                <Button variant="secondary" aria-pressed={muted} onClick={toggleMute}>
                  {muted ? (
                    <MicOff className="size-4" aria-hidden />
                  ) : (
                    <Mic className="size-4" aria-hidden />
                  )}
                  {muted ? 'Unmute' : 'Mute'}
                </Button>
              )}
              <Button variant="danger" onClick={() => handle.current?.hangUp()}>
                <PhoneOff className="size-4" aria-hidden /> End call
              </Button>
            </div>
          </>
        ) : options ? (
          <WaysToCall
            options={options}
            inviteBy={inviteBy}
            onInviteBy={setPicked}
            onStart={start}
            again={phase.step === 'over'}
          />
        ) : error ? (
          <p role="alert" className="text-sm text-sindoor-700">
            {describeError(error)}
          </p>
        ) : (
          <PanelSkeleton lines={2} />
        )}
      </div>
    </section>
  );
}

function describeState(
  state: VoiceState,
  name: string,
  invite: { sending: boolean; result: VoiceCallInvite | undefined; by: MessageChannel },
): string {
  if (state === 'talking') return 'Connected';
  if (state === 'reconnecting') return 'Your internet connection dropped. Reconnecting…';
  if (state === 'away')
    return `${name} dropped off. Waiting for them to come back. The same link still works.`;
  if (invite.sending) return 'You are connected. Preparing the link…';
  if (!invite.result) return 'The link could not be prepared. Try again.';
  if (invite.result.sent)
    return `Link sent by ${CHANNEL_LABEL[invite.by]}. Waiting for ${name} to open it.`;
  return `${invite.result.error ? `${invite.result.error} ` : ''}Send ${name} the link, then wait here for them to join.`;
}

function WaysToCall({
  options,
  inviteBy,
  onInviteBy,
  onStart,
  again,
}: {
  options: ContactOptions;
  inviteBy: MessageChannel;
  onInviteBy: (channel: MessageChannel) => void;
  onStart: () => void;
  again: boolean;
}) {
  const { mode, reason } = options.call;
  const blocked = mode === 'BLOCKED';
  return (
    <>
      <RecentContact events={options.recent} />
      {!blocked && (
        <>
          <p className="text-sm text-ink-600">
            Talk from this browser. {options.name} gets a link and answers on a phone with internet.
          </p>
          <ChannelPicker
            label="Send the call link by"
            options={options}
            value={inviteBy}
            onChange={onInviteBy}
          />
        </>
      )}
      {reason && (
        <p className={blocked ? 'text-sm text-sindoor-700' : 'text-sm text-ink-500'}>{reason}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {!blocked && (
          <Button disabled={options.messages[inviteBy].mode === 'BLOCKED'} onClick={onStart}>
            <Phone className="size-4" aria-hidden /> {again ? 'Call again' : 'Start call'}
          </Button>
        )}
        {options.phone && (
          <a
            href={`tel:+91${options.phone}`}
            className={buttonClasses({ variant: 'secondary' })}
            title="For people without internet. Uses your own phone and its call charges."
          >
            Dial from my phone
          </a>
        )}
      </div>
    </>
  );
}

/** Every way to pass the link on, the chosen one first. A text can get lost, so sending can be repeated. */
function InviteLinks({
  call,
  options,
  text,
  first,
  sending,
  onSend,
}: {
  call: VoiceCallStarted;
  options: ContactOptions;
  /** Missing until the server has opened the link. */
  text: string | undefined;
  first: MessageChannel;
  sending: boolean;
  onSend: (channel: MessageChannel) => void;
}) {
  const copy = () =>
    navigator.clipboard.writeText(call.joinUrl).then(
      () => toast.success('Call link copied'),
      () => toast.error('Could not copy the link'),
    );
  const channels = [first, ...MESSAGE_CHANNELS.filter((c) => c !== first)].filter(
    (c) => options.messages[c].mode !== 'BLOCKED',
  );
  return (
    <div className="flex flex-wrap gap-2">
      {channels.map((channel) => {
        const variant = channel === first ? 'primary' : 'secondary';
        // A new tab, because opening another app from this one can count as leaving the page.
        return options.messages[channel].mode === 'DEVICE' && options.phone && text ? (
          <a
            key={channel}
            href={deviceMessageLink(channel, options.phone, text)}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses({ size: 'sm', variant })}
          >
            <ExternalLink className="size-4" aria-hidden /> Send in {CHANNEL_LABEL[channel]}
          </a>
        ) : (
          <Button
            key={channel}
            size="sm"
            variant={text ? 'secondary' : variant}
            disabled={sending}
            onClick={() => onSend(channel)}
          >
            <Send className="size-4" aria-hidden /> Send by {CHANNEL_LABEL[channel]}
            {text && channel === first && ' again'}
          </Button>
        );
      })}
      {text && (
        <Button variant="secondary" size="sm" onClick={copy}>
          <Copy className="size-4" aria-hidden /> Copy link
        </Button>
      )}
    </div>
  );
}

/** Time since `since`, as m:ss. */
function CallTimer({ since }: { since: number }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const show = () => setSeconds(Math.floor((Date.now() - since) / 1000));
    show();
    const timer = setInterval(show, 1000);
    return () => clearInterval(timer);
  }, [since]);
  return (
    <p className="text-2xl font-semibold text-ink-900 tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </p>
  );
}
