import type { MessageChannel } from '../enums';

/** Opens the staff member's own WhatsApp or SMS app with the number and text filled in. */
export function deviceMessageLink(channel: MessageChannel, phone10: string, text: string): string {
  const body = encodeURIComponent(text);
  return channel === 'WHATSAPP'
    ? `https://wa.me/91${phone10}?text=${body}`
    : // "?&body=" is the form that both Android and iOS read.
      `sms:+91${phone10}?&body=${body}`;
}
