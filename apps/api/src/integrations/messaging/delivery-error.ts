/** Fields that Twilio (`status`, `code`) and Nodemailer (`responseCode`, `code`) put on their errors. */
interface ProviderError {
  message?: string;
  code?: string | number;
  status?: number;
  responseCode?: number;
}

const TWILIO_RATE_LIMITED = 20429;

/** True if sending again soon may work: the provider or the network failed, rather than refusing. */
export function isTemporary(err: unknown): boolean {
  const { code, status, responseCode } = err as ProviderError;
  if (responseCode !== undefined) return responseCode < 500; // SMTP: 4xx is temporary, 5xx is final.
  return status === undefined || status >= 500 || code === TWILIO_RATE_LIMITED;
}

/** One log line with the provider's error code. Twilio repeats phone numbers in messages: hide them. */
export function describeDeliveryError(err: unknown): string {
  const { message, code, status, responseCode } = err as ProviderError;
  const text = (message ?? String(err)).replace(/\+?\d{10,15}/g, '******');
  const http = status ?? responseCode;
  const details = [code && `code ${code}`, http && `status ${http}`].filter(Boolean).join(', ');
  return details ? `${text} (${details})` : text;
}
