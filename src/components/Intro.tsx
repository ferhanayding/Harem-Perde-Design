import { useI18n } from "@/i18n";
import { delay } from "@/lib/reveal";
import { site } from "@/data/site";
import { referenceCount } from "@/data/references";

// Countries with completed projects: Azerbaijan, Norway, Georgia, Tajikistan (see references).
const COUNTRIES = 4;

export default function Intro() {
  const { t } = useI18n();
  const stats = [
    { value: site.founded, label: t.intro.stats.year },
    { value: referenceCount, label: t.intro.stats.projects },
    { value: COUNTRIES, label: t.intro.stats.countries },
  ];

  return (
    <section aria-label={t.intro.label} className="bg-linen">
      <div className="wrap grid gap-10 py-24 md:grid-cols-12 md:py-36">
        <p className="label text-stone md:col-span-3 md:pt-3" data-reveal>
          {t.intro.label}
        </p>
        <p
          className="font-serif text-[clamp(1.55rem,2.9vw,2.65rem)] font-light leading-[1.28] md:col-span-9"
          data-reveal
        >
          {t.intro.statement}
        </p>

        <dl className="mt-10 grid grid-cols-3 border-t border-ink/15 md:col-span-9 md:col-start-4 md:mt-16">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className="flex flex-col-reverse pr-3 pt-6 md:pt-8"
              data-reveal
              style={delay(i * 90)}
            >
              <dt className="label mt-3 text-stone">{s.label}</dt>
              <dd className="font-serif text-[clamp(2.25rem,5vw,4.25rem)] font-light lining-nums leading-none">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
