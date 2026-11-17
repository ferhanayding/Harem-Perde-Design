import Image from "next/image";
import { useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { collection } from "@/data/media";
import SectionHeading from "./SectionHeading";
import Lightbox from "./Lightbox";
import { ArrowLeft, ArrowRight } from "./Icons";

const pad = (n: number) => String(n).padStart(2, "0");

export default function Collection() {
  const { t } = useI18n();
  const rail = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState<number | null>(null);

  const scroll = (dir: 1 | -1) => {
    const el = rail.current;
    if (!el) return;
    const item = el.querySelector("li");
    const step = item ? item.getBoundingClientRect().width + 24 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step * 2, behavior: "smooth" });
  };

  return (
    <section id="collection" aria-labelledby="collection-title" className="bg-ink text-linen">
      <div className="wrap py-24 md:py-32">
        <SectionHeading id="collection-title" dark index="02" label={t.collection.label} title={t.collection.title}>
          <p>{t.collection.text}</p>
        </SectionHeading>
      </div>

      <ul
        ref={rail}
        className="rail-pad no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto md:gap-6"
        data-reveal
      >
        {collection.map((photo, i) => (
          <li key={photo.src} className="w-[68vw] max-w-[380px] shrink-0 snap-start sm:w-[42vw] md:w-[30vw] lg:w-[23vw]">
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="group relative block aspect-[3/4] w-full overflow-hidden bg-espresso"
            >
              <Image
                src={photo.src}
                alt={`${t.collection.label} — N° ${pad(i + 1)}`}
                fill
                sizes="(min-width: 1024px) 23vw, (min-width: 768px) 30vw, (min-width: 640px) 42vw, 68vw"
                className="object-cover transition-transform duration-[1400ms] ease-soft group-hover:scale-[1.05]"
              />
            </button>
            <p className="label mt-3 text-linen/45">N° {pad(i + 1)}</p>
          </li>
        ))}
      </ul>

      <div className="wrap flex items-center justify-between gap-6 pb-24 pt-10 md:pb-32 md:pt-12">
        <a href="#contact" className="label link-line">
          {t.collection.cta} <ArrowRight size={14} />
        </a>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => scroll(-1)}
            aria-label={t.collection.prev}
            className="flex h-12 w-12 items-center justify-center border border-linen/25 transition-colors hover:bg-linen hover:text-ink"
          >
            <ArrowLeft />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            aria-label={t.collection.next}
            className="flex h-12 w-12 items-center justify-center border border-linen/25 transition-colors hover:bg-linen hover:text-ink"
          >
            <ArrowRight />
          </button>
        </div>
      </div>

      {open !== null && (
        <Lightbox photos={collection} start={open} title={t.collection.label} onClose={() => setOpen(null)} />
      )}
    </section>
  );
}
