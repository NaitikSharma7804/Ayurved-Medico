'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Locale } from '@pamch/shared-types';
import { getDictionary, type Dictionary } from '@pamch/i18n';

interface LangContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: Dictionary;
}

const STORAGE_KEY = 'pamch_locale';
const VALID_LOCALES: Locale[] = ['en', 'hi', 'pa'];

const LanguageContext = createContext<LangContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as Locale | null;
      if (saved && VALID_LOCALES.includes(saved)) {
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // ignore storage errors in restricted browsers
    }
  }, []);

  function setLocale(loc: Locale) {
    setLocaleState(loc);
    try {
      window.localStorage.setItem(STORAGE_KEY, loc);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = loc;
    }
  }

  const t = getDictionary(locale) as unknown as Dictionary;
  return (
    <LanguageContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      locale: 'en' as Locale,
      setLocale: () => undefined,
      t: getDictionary('en'),
    };
  }
  return ctx;
}
