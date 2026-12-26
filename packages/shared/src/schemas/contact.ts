import { z } from 'zod';
import { CONTACT_PARTIES, MESSAGE_CHANNELS } from '../enums';
import { requiredText } from './common';

/** Twilio splits a longer SMS into parts and charges each one. */
export const DIRECT_MESSAGE_MAX = 1000;

export const ContactRefSchema = z.object({
  party: z.enum(CONTACT_PARTIES),
  id: requiredText(40),
});
export type ContactRef = z.output<typeof ContactRefSchema>;

export const SendDirectMessageSchema = ContactRefSchema.extend({
  channel: z.enum(MESSAGE_CHANNELS),
  body: requiredText(DIRECT_MESSAGE_MAX),
});
export type SendDirectMessageData = z.output<typeof SendDirectMessageSchema>;

export const StartVoiceCallSchema = ContactRefSchema.extend({
  /** How the person will get the link that answers the call. It is sent by a second request. */
  inviteBy: z.enum(MESSAGE_CHANNELS),
});
export type StartVoiceCallData = z.output<typeof StartVoiceCallSchema>;

export const InviteToCallSchema = z.object({
  channel: z.enum(MESSAGE_CHANNELS),
  /** Only its hash is stored, so the browser that started the call sends it along. */
  linkToken: z.string().regex(/^[0-9a-f]{32}$/),
});
export type InviteToCallData = z.output<typeof InviteToCallSchema>;
