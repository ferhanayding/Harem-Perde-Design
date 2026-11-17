import { LANGS, useI18n } from "@/i18n";

export default function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t.nav.language} className={`flex items-center gap-1 ${className}`}>
      {LANGS.map((code) => {
        const active = code === lang;
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={active}
            onClick={() => setLang(code)}
            className={`label px-1.5 py-2 transition-opacity duration-300 ${
              active ? "opacity-100 underline decoration-1 underline-offset-[6px]" : "opacity-50 hover:opacity-100"
            }`}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
