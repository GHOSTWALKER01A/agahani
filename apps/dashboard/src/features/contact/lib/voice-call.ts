import type { IMicrophoneAudioTrack } from 'agora-rtc-sdk-ng';
import {
  startVoiceSession,
  voiceProblem,
  type MessageChannel,
  type StartVoiceCallData,
  type VoiceCallInvite,
  type VoiceCallStarted,
  type VoiceCallStatus,
  type VoiceEnd,
  type VoiceProblem,
  type VoiceState,
} from '@agahani/shared';
import { api, apiFetch, describeError } from '@/core/api/client';

interface CallEvents {
  /** Fires first with `waiting`, once this browser is connected: the time to send the link. */
  state: (state: VoiceState, call: VoiceCallStarted) => void;
  /** The call is over, for whatever reason. Fires once. */
  ended: (message: string) => void;
  soundBlocked: () => void;
}

export interface VoiceCallHandle {
  invite: (channel: MessageChannel) => Promise<VoiceCallInvite>;
  hangUp: () => void;
  setMuted: (muted: boolean) => Promise<void>;
  /** For a closing page, where nothing else runs any more. */
  endOnServer: () => void;
}

/** Someone who taps the link in its last seconds still needs a moment to join. */
const ANSWER_GRACE_MS = 20_000;

const PROBLEM: Record<VoiceProblem, string> = {
  'microphone-blocked':
    'The browser has no access to the microphone. Allow it for this site, then call again.',
  'microphone-missing': 'No microphone was found. Connect one, then call again.',
  'microphone-busy': 'Another app is using the microphone. Close it, then call again.',
  unsupported: 'This browser cannot make calls. Use an up-to-date Chrome, Edge, Firefox or Safari.',
  refused:
    'Agora refused the call. An admin should check AGORA_APP_ID and AGORA_APP_CERTIFICATE on the server.',
  connection: 'Could not connect the call. Check your internet connection and try again.',
};

function describeEnd(end: VoiceEnd, name: string): string {
  switch (end.reason) {
    case 'hung-up':
      return 'Call ended.';
    case 'they-hung-up':
      return `${name} hung up.`;
    case 'no-answer':
      return `${name} did not open the link in time.`;
    case 'they-left':
      return `${name} dropped off and did not come back.`;
    case 'time-limit':
      return 'The call ended because it reached one hour.';
    case 'microphone-lost':
      return 'Your microphone stopped working, so the call ended.';
    case 'disconnected':
      return 'Your internet connection was lost, so the call ended.';
    case 'failed': {
      const problem = voiceProblem(end.error);
      return problem ? PROBLEM[problem] : describeError(end.error);
    }
  }
}

/** Starts a call and keeps it running until someone hangs up. Returns at once; `on` reports progress. */
export function startVoiceCall(
  request: StartVoiceCallData,
  name: string,
  on: CallEvents,
): VoiceCallHandle {
  let call: VoiceCallStarted | undefined;
  let ended = false;

  // `keepalive` lets the request finish after its page is gone. If it fails, the link expires by itself.
  const endOnServer = () => {
    if (call)
      apiFetch(`/contact/calls/${call.callId}/end`, {
        method: 'POST',
        json: {},
        keepalive: true,
      }).catch(() => undefined);
  };

  const session = startVoiceSession<IMicrophoneAudioTrack>({
    // Loaded on the first call only: the SDK is large and most visits never call anyone.
    loadSdk: async () => (await import('agora-rtc-sdk-ng')).default,
    getCredentials: async () => {
      call = await api.post<VoiceCallStarted>('/contact/calls', request);
      if (ended) endOnServer(); // cancelled while this was on its way
      return call.credentials;
    },
    theyHungUp: async () =>
      (await api.get<VoiceCallStatus>(`/contact/calls/${call!.callId}`)).ended,
    onState: (state) => on.state(state, call!),
    onEnd: (end) => {
      ended = true;
      endOnServer();
      on.ended(describeEnd(end, name));
    },
    onSoundBlocked: on.soundBlocked,
  });

  return {
    invite: async (channel) => {
      const { callId, linkToken } = call!;
      const invite = await api.post<VoiceCallInvite>(`/contact/calls/${callId}/invite`, {
        channel,
        linkToken,
      });
      session.waitUntil(new Date(invite.expiresAt).getTime() + ANSWER_GRACE_MS);
      return invite;
    },
    hangUp: () => session.hangUp(),
    setMuted: session.setMuted,
    endOnServer,
  };
}
