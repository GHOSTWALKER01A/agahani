/**
 * Site-wide brand & compliance configuration for agahani.in.
 *
 * Editorial rules:
 *  - Avoid unsubstantiated marketing adjectives on processed staples.
 *  - GI names ("Katarni rice", "Mithila makhana") appear only when NEXT_PUBLIC_GI_AUTHORISED === 'true'.
 *  - Recipes describe taste and culinary tradition only; zero health claims.
 */
export const LOCALE_COOKIE_KEY = 'agahani_lang';

export const GI_AUTHORISED = process.env.NEXT_PUBLIC_GI_AUTHORISED === 'true';

export const SITE = {
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME || 'Agahani',
  fssai: process.env.NEXT_PUBLIC_FSSAI_LICENCE || '',
  eprReg: process.env.NEXT_PUBLIC_EPR_REGISTRATION || '',
  phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || '',
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '919000000000').replace(/\D/g, ''),
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'hello@agahani.in',
  googleReviewsUrl: process.env.NEXT_PUBLIC_GOOGLE_REVIEWS_URL || '',
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '',
  takeBackBoxLive: process.env.NEXT_PUBLIC_POUCH_TAKEBACK === 'true',
};

export function whatsappUrl(message: string) {
  return `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
}
