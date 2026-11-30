import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import az from "@/locales/az.json";
import en from "@/locales/en.json";
import ru from "@/locales/ru.json";
import tr from "@/locales/tr.json";

export const LANGS = ["az", "en", "ru", "tr"] as const;
export type Lang = (typeof LANGS)[number];
export type Dict = typeof az;

const dictionaries: Record<Lang, Dict> = { az, en, ru, tr };
// Not "language": that key also holds languages chosen in the dashboard by earlier versions.
const STORAGE_KEY = "site-language";
const DEFAULT_LANG: Lang = "az";

const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang);

/** The shop is in Azerbaijan: the site opens in Azerbaijani, whatever the browser's language, until someone picks another. */
function savedLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch {}
  return DEFAULT_LANG;
}

type I18n = { lang: Lang; t: Dict; setLang: (lang: Lang) => void };

const I18nContext = createContext<I18n>({ lang: DEFAULT_LANG, t: az, setLang: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);

  useEffect(() => {
    setLangState(savedLang());
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }, []);

  const value = useMemo(() => ({ lang, t: dictionaries[lang], setLang }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
