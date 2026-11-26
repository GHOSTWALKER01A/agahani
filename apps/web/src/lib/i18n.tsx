'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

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

const STORAGE_KEY = 'agahani_lang';

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'hi' || saved === 'en') {
        setLocaleState(saved);
        document.documentElement.lang = saved === 'hi' ? 'hi-IN' : 'en-IN';
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('hi')) {
        setLocaleState('hi');
        document.documentElement.lang = 'hi-IN';
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.cookie = `${STORAGE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next === 'hi' ? 'hi-IN' : 'en-IN';
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback((en: string, hi: string) => (locale === 'hi' ? hi : en), [locale]);

  return <LocaleContext.Provider value={{ locale, setLocale, t }}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}
