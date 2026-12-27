'use client';

import { createContext, useContext, useEffect, useState } from 'react';

export type UiLang = 'zh' | 'en';

interface LangContextValue {
  lang: UiLang;
  toggleLang: () => void;
  t: (zh: string, en: string) => string;
}

const LangContext = createContext<LangContextValue>({
  lang: 'zh',
  toggleLang: () => {},
  t: (zh) => zh,
});

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<UiLang>('zh');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem('banstar_lang');
    if (saved === 'en' || saved === 'zh') {
      setLang(saved);
    }
  }, []);

  const toggleLang = () => {
    setLang((prev) => {
      const next: UiLang = prev === 'zh' ? 'en' : 'zh';
      if (typeof window !== 'undefined') {
        localStorage.setItem('banstar_lang', next);
      }
      return next;
    });
  };

  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en);

  return (
    <LangContext.Provider value={{ lang, toggleLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}
