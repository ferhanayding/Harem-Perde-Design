import Image from "next/image";
import { useI18n } from "@/i18n";
import { site } from "@/data/site";
import { showroom } from "@/data/media";

export default function About() {
  const { t } = useI18n();

  return (
    <section id="about" aria-labelledby="about-title" className="bg-linen">
      <div className="wrap grid gap-14 py-24 md:grid-cols-12 md:gap-10 md:py-36">
        <figure className="md:col-span-5" data-reveal>
          <div className="overflow-hidden bg-sand">
            <Image
              src={showroom.src}
              width={showroom.width}
              height={showroom.height}
              sizes="(min-width: 768px) 40vw, 100vw"
              alt={t.about.caption}
              className="h-auto w-full"
            />
          </div>
          <figcaption className="label mt-4 text-stone">{t.about.caption}</figcaption>
        </figure>

        <div className="flex flex-col justify-center md:col-span-6 md:col-start-7" data-reveal>
          <p className="label flex items-center gap-3 text-stone">
            <span>04</span>
            <span aria-hidden="true" className="h-px w-8 bg-current" />
            <span>{t.about.label}</span>
          </p>
          <h2 id="about-title" className="display mt-6 text-[clamp(2.25rem,4.8vw,4.5rem)]">
            {t.about.title}
          </h2>
          <p className="mt-10 font-serif text-[1.4rem] leading-[1.4] md:text-[1.65rem]">{t.about.lead}</p>
          <p className="mt-6 text-[15px] leading-relaxed text-ink/70">{t.about.body}</p>
          <p className="label mt-12 border-t border-ink/15 pt-6 text-stone">
            {site.company} · {site.founded}
          </p>
        </div>
      </div>
    </section>
  );
}
