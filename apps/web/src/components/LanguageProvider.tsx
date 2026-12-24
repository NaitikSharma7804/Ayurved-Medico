'use client';

import React, { createContext, useContext, useState } from 'react';
import type { Locale } from '@pamch/shared-types';
import { getDictionary, type Dictionary } from '@pamch/i18n';

interface LangContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: Dictionary;
}

const LanguageContext = createContext<LangContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en');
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
