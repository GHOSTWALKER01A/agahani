import type { ContactParty, MessageChannel } from '../enums';

/**
 * SERVER: Agahani's own number or service does it.
 * DEVICE: the server can't, so the staff member's own app opens with everything filled in.
 * BLOCKED: not allowed or not possible; `reason` says why.
 */
export type ContactRouteMode = 'SERVER' | 'DEVICE' | 'BLOCKED';

export interface ContactRoute {
  mode: ContactRouteMode;
  reason: string | null;
}

/** An earlier call, or a message that Agahani's own number sent. */
export interface ContactEvent {
  kind: 'CALL' | 'MESSAGE';
  at: string;
  /** First name of the staff member; null if their account is gone. */
  by: string | null;
  /** Calls only: whether the person opened the link and joined. */
  answered: boolean;
}

export interface ContactOptions {
  party: ContactParty;
  id: string;
  name: string;
  /** 10-digit mobile; null when this person may not be contacted. */
  phone: string | null;
  preferredChannel: MessageChannel;
  messages: Record<MessageChannel, ContactRoute>;
  call: ContactRoute;
  /** The latest few, newest first, so that two colleagues do not both contact someone. */
  recent: ContactEvent[];
}

/** What a browser needs to enter one Agora voice channel. */
export interface VoiceCredentials {
  appId: string;
  channel: string;
  token: string;
  uid: number;
}

export interface VoiceCallStarted {
  callId: string;
  credentials: VoiceCredentials;
  linkToken: string;
  joinUrl: string;
}

export interface VoiceCallInvite {
  /** For the staff member's own app, when the server did not send it. */
  text: string;
  /** False: the staff member has to pass the link on (see `error`, if sending was tried). */
  sent: boolean;
  error: string | null;
  /** The link can be answered until then. */
  expiresAt: string;
}

export interface VoiceCallStatus {
  ended: boolean;
}

/** Shown on the public page before the person answers. */
export interface PublicVoiceCall {
  callerName: string;
  calleeName: string;
  /** They already joined once, so this is a return to a running call. */
  answered: boolean;
}
