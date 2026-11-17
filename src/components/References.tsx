import { useI18n } from "@/i18n";
import { references } from "@/data/references";
import { Plus } from "./Icons";

const pad = (n: number) => String(n).padStart(2, "0");

export default function References() {
  const { t } = useI18n();

  return (
    <section id="references" aria-labelledby="references-title" className="bg-paper">
      <div className="wrap grid gap-14 py-24 md:grid-cols-12 md:gap-10 md:py-32">
        <div className="md:col-span-4">
          <div className="md:sticky md:top-[calc(var(--header-h)+3rem)]" data-reveal>
            <p className="label flex items-center gap-3 text-stone">
              <span>03</span>
              <span aria-hidden="true" className="h-px w-8 bg-current" />
              <span>{t.references.label}</span>
            </p>
            <h2 id="references-title" className="display mt-6 text-[clamp(2.25rem,4.4vw,4rem)]">
              {t.references.title}
            </h2>
            <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-ink/70">{t.references.text}</p>
          </div>
        </div>

        <div className="border-t border-ink/15 md:col-span-8">
          {references.map((category, i) => (
            <details key={category.key} open={i === 0} className="group border-b border-ink/15" data-reveal>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 md:py-8 [&::-webkit-details-marker]:hidden">
                <span className="flex items-baseline gap-5">
                  <span className="label w-6 shrink-0 text-stone">{pad(i + 1)}</span>
                  <span className="font-serif text-[1.6rem] leading-tight md:text-[2.1rem]">
                    {t.references.categories[category.key]}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-4 text-stone">
                  <span className="label tabular-nums">{category.items.length}</span>
                  <Plus size={20} className="transition-transform duration-500 ease-soft group-open:rotate-45" />
                </span>
              </summary>
              <ul className="grid gap-x-10 pb-10 sm:grid-cols-2 sm:pl-11">
                {category.items.map((item) => (
                  <li key={item} className="border-t border-ink/10 py-3 text-[15px] leading-snug text-ink/80">
                    {item}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
