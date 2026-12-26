import { createHmac, timingSafeEqual } from 'node:crypto';
import { InboundWebhookSchema } from '@agahani/shared';

/** One reply from a farmer or customer, whichever provider delivered it. */
export interface InboundReply {
  /** 10 digits */
  phone: string;
  text?: string;
  latitude?: number;
  longitude?: number;
  providerMessageId?: string;
}

export type ReplyIntent =
  'SELL_PRODUCE' | 'STOP_OPT_OUT' | 'START_OPT_IN' | 'LOCATION_PIN' | 'INBOX';

const MAX_TEXT = 1000;
// Whole replies only: "band gobhi" is a cabbage. The English words are Twilio's own opt-out words.
const STOP = new Set(
  'STOP|STOPALL|STOP ALL|UNSUBSCRIBE|CANCEL|END|QUIT|BAND|BAND KARO|बंद|बंद करो|बंद करें'.split('|'),
);
const START = new Set('START|UNSTOP|CHALU|CHALU KARO|चालू|चालू करो|चालू करें'.split('|'));

export function intentOf(reply: InboundReply): ReplyIntent {
  if (reply.latitude !== undefined && reply.longitude !== undefined) return 'LOCATION_PIN';
  const words = (reply.text ?? '')
    .replace(/[\p{P}\p{S}\s]+/gu, ' ')
    .trim()
    .toUpperCase();
  if (words === '1' || words === '१') return 'SELL_PRODUCE';
  if (STOP.has(words)) return 'STOP_OPT_OUT';
  if (START.has(words)) return 'START_OPT_IN';
  return 'INBOX';
}

/** A foreign number must not pass for an Indian one that ends in the same ten digits. */
function indianMobile(raw: unknown): string | undefined {
  return /^(?:91|0)?([6-9]\d{9})$/.exec(String(raw ?? '').replace(/\D/g, ''))?.[1];
}

const text = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, MAX_TEXT) : undefined;
const degrees = (value: unknown, limit: number) => {
  const n = value == null || value === '' ? NaN : Number(value);
  return Math.abs(n) <= limit ? n : undefined;
};

function reply(from: unknown, rest: Omit<InboundReply, 'phone'>): InboundReply[] {
  const phone = indianMobile(from);
  return phone ? [{ phone, ...rest }] : [];
}

/** Our own simple format, for an adapter in front of the API or for trying it out. */
function readSimple(body: unknown): InboundReply[] | undefined {
  const parsed = InboundWebhookSchema.safeParse(body);
  if (!parsed.success) return undefined;
  const { fromPhone, latitude, longitude, providerMessageId } = parsed.data;
  return reply(fromPhone, {
    text: text(parsed.data.text),
    latitude,
    longitude,
    providerMessageId: providerMessageId ?? undefined,
  });
}

/** Twilio posts a form: https://www.twilio.com/docs/messaging/guides/webhook-request */
export function readTwilioReplies(body: unknown): InboundReply[] {
  const form = (body ?? {}) as Record<string, unknown>;
  return (
    readSimple(body) ??
    reply(form.From, {
      text: text(form.Body),
      latitude: degrees(form.Latitude, 90),
      longitude: degrees(form.Longitude, 180),
      providerMessageId: text(form.MessageSid),
    })
  );
}

interface MetaMessage {
  id?: string;
  from?: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  location?: { latitude?: number; longitude?: number };
}
interface MetaPayload {
  entry?: { changes?: { value?: { messages?: MetaMessage[] } }[] }[];
}

/** WhatsApp Cloud API. Delivery receipts come to the same address and hold no messages. */
export function readWhatsappReplies(body: unknown): InboundReply[] {
  const simple = readSimple(body);
  if (simple) return simple;
  const messages = ((body ?? {}) as MetaPayload).entry
    ?.flatMap((entry) => entry.changes ?? [])
    .flatMap((change) => change.value?.messages ?? []);
  return (messages ?? []).flatMap((m) =>
    reply(m.from, {
      text: text(
        m.text?.body ??
          m.button?.text ??
          m.interactive?.button_reply?.title ??
          m.interactive?.list_reply?.title,
      ),
      latitude: degrees(m.location?.latitude, 90),
      longitude: degrees(m.location?.longitude, 180),
      providerMessageId: text(m.id),
    }),
  );
}

const sameText = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

export function isSignedByMeta(secret: string, rawBody: string, signature = ''): boolean {
  return sameText(
    `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`,
    signature,
  );
}

/** Meta's check of a new webhook address: returns the text to send back, or undefined to refuse. */
export function answerMetaChallenge(
  verifyToken: string | undefined,
  query: Record<string, unknown>,
): string | undefined {
  const token = String(query['hub.verify_token'] ?? '');
  if (!verifyToken || query['hub.mode'] !== 'subscribe' || !sameText(verifyToken, token))
    return undefined;
  return String(query['hub.challenge'] ?? '');
}
