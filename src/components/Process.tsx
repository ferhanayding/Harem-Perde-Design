import { useI18n } from "@/i18n";
import { delay } from "@/lib/reveal";
import SectionHeading from "./SectionHeading";

export default function Process() {
  const { t } = useI18n();

  return (
    <section aria-labelledby="process-title" className="bg-linen">
      <div className="wrap border-t border-ink/15 py-24 md:py-32">
        <SectionHeading id="process-title" index="05" label={t.process.label} title={t.process.title} />

        <ol className="mt-16 grid gap-x-8 gap-y-12 sm:grid-cols-2 md:mt-24 lg:grid-cols-4">
          {t.process.steps.map((step, i) => (
            <li key={step.title} className="border-t border-ink/20 pt-6" data-reveal style={delay(i * 90)}>
              <span className="font-serif text-[2.75rem] font-light lining-nums leading-none text-accent">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-10 font-serif text-[1.65rem] leading-tight">{step.title}</h3>
              <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-ink/65">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
