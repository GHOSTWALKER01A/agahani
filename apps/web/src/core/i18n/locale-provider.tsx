'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { LOCALE_COOKIE_KEY } from '@/core/config/site';

export type Locale = 'en' | 'hi';

export interface BiText {
  en: string;
  hi: string;
}

const LocaleContext = createContext<{
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (en: string, hi: string) => string;
}>({
  locale: 'en',
  setLocale: () => undefined,
  t: (en) => en,
});

export { LOCALE_COOKIE_KEY };

/** Bilingual Hindi/English provider hydrated from SSR cookie to prevent initial language flash. */
export function LocaleProvider({
  initialLocale = 'en',
  children,
}: {
  initialLocale?: Locale;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCALE_COOKIE_KEY);
      if ((saved === 'hi' || saved === 'en') && saved !== locale) {
        setLocaleState(saved);
        document.cookie = `${LOCALE_COOKIE_KEY}=${saved}; path=/; max-age=31536000; SameSite=Lax`;
        document.documentElement.lang = saved === 'hi' ? 'hi-IN' : 'en-IN';
        return;
      }
      if (
        !saved &&
        initialLocale === 'en' &&
        typeof navigator !== 'undefined' &&
        navigator.language.toLowerCase().startsWith('hi')
      ) {
        setLocaleState('hi');
        document.cookie = `${LOCALE_COOKIE_KEY}=hi; path=/; max-age=31536000; SameSite=Lax`;
        document.documentElement.lang = 'hi-IN';
      }
    } catch {
      // ignore storage restrictions
    }
  }, [initialLocale, locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_COOKIE_KEY, next);
      document.cookie = `${LOCALE_COOKIE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next === 'hi' ? 'hi-IN' : 'en-IN';
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const t = useCallback((en: string, hi: string) => (locale === 'hi' ? hi : en), [locale]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>{children}</LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
