import Image from "next/image";
import { useState } from "react";
import { useI18n } from "@/i18n";
import { projects, type Project } from "@/data/media";
import SectionHeading from "./SectionHeading";
import Lightbox from "./Lightbox";
import { ArrowRight, ArrowUpRight, Play } from "./Icons";

const pad = (n: number) => String(n).padStart(2, "0");

export default function Projects() {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState<{ project: Project; start: number } | null>(null);
  const [playVideo, setPlayVideo] = useState(false);
  const [featured, ...rest] = projects;
  const { highlight } = featured;

  return (
    <section id="projects" aria-labelledby="projects-title" className="bg-linen">
      <div className="wrap border-t border-ink/15 py-24 md:py-32">
        <SectionHeading id="projects-title" index="01" label={t.projects.label} title={t.projects.title}>
          <p>{t.projects.text}</p>
          <a href="#references" className="label link-line mt-6 text-ink">
            {t.projects.all} <ArrowRight size={14} />
          </a>
        </SectionHeading>

        {/* Featured project */}
        <article className="mt-16 grid gap-10 md:mt-24 md:grid-cols-12 md:gap-12">
          <div className="relative aspect-[16/10] overflow-hidden bg-sand md:col-span-7" data-reveal>
            {playVideo && featured.video ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${featured.video}?autoplay=1&rel=0&playsinline=1`}
                title={featured.name}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="absolute inset-0 h-full w-full"
              />
            ) : (
              <button type="button" onClick={() => setPlayVideo(true)} className="group absolute inset-0 text-left">
                <Image
                  src={featured.photos[0].src}
                  alt={featured.name}
                  fill
                  sizes="(min-width: 768px) 58vw, 100vw"
                  className="object-cover transition-transform duration-[1400ms] ease-soft group-hover:scale-[1.03]"
                />
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
                <span className="absolute bottom-5 left-5 flex items-center gap-4 text-linen md:bottom-7 md:left-7">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border border-linen/70 transition-colors duration-300 group-hover:bg-linen group-hover:text-ink">
                    <Play size={16} className="translate-x-px" />
                  </span>
                  <span className="label">{t.projects.play}</span>
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-col md:col-span-5" data-reveal>
            <p className="label text-accent">{t.projects.featured}</p>
            <h3 className="display mt-4 text-[clamp(2rem,3.6vw,3.25rem)]">{featured.name}</h3>
            <p className="label mt-4 text-stone">{featured.location[lang]}</p>
            <p className="mt-8 text-[15px] leading-relaxed text-ink/75">{t.projects.featureText}</p>
            <button
              type="button"
              onClick={() => setOpen({ project: featured, start: 0 })}
              className="label link-line mt-10 self-start md:mt-auto"
            >
              {t.projects.view} · {featured.photos.length} {t.projects.photos}
            </button>
          </div>
        </article>

        {/* Photos of the featured project: one large, the rest in a grid */}
        {highlight !== undefined && (
          <figure className="mt-10 md:mt-12" data-reveal>
            <button
              type="button"
              onClick={() => setOpen({ project: featured, start: highlight })}
              className="group relative block aspect-[1206/632] w-full overflow-hidden bg-sand"
            >
              <Image
                src={featured.photos[highlight].src}
                alt={t.projects.opening}
                fill
                sizes="(min-width: 1440px) 1330px, 100vw"
                className="object-cover object-bottom transition-transform duration-[1400ms] ease-soft group-hover:scale-[1.02]"
              />
            </button>
            <figcaption className="mt-4 text-[15px] text-ink/70">{t.projects.opening}</figcaption>
          </figure>
        )}
        <ul className="mt-6 grid grid-cols-2 gap-3 md:mt-8 md:grid-cols-3 md:gap-5">
          {featured.photos.map((photo, i) =>
            i === 0 || i === highlight ? null : (
              <li key={photo.src} data-reveal>
                <button
                  type="button"
                  onClick={() => setOpen({ project: featured, start: i })}
                  className="group relative block aspect-[4/5] w-full overflow-hidden bg-sand"
                >
                  <Image
                    src={photo.src}
                    alt={`${featured.name} — ${i + 1}`}
                    fill
                    sizes="(min-width: 768px) 31vw, 50vw"
                    className="object-cover transition-transform duration-[1400ms] ease-soft group-hover:scale-[1.04]"
                  />
                </button>
              </li>
            )
          )}
        </ul>

        {/* Other projects — staggered two-column grid */}
        <ul className="mt-24 grid gap-x-10 gap-y-16 md:mt-36 md:grid-cols-2 lg:gap-x-16">
          {rest.map((project, i) => (
            <li key={project.slug} className={i % 2 === 1 ? "md:mt-32" : ""} data-reveal>
              <button type="button" onClick={() => setOpen({ project, start: 0 })} className="group block w-full text-left">
                <span className="relative block aspect-[5/4] overflow-hidden bg-sand">
                  <Image
                    src={project.photos[0].src}
                    alt={`${project.name}, ${project.location[lang]}`}
                    fill
                    sizes="(min-width: 768px) 46vw, 100vw"
                    className="object-cover transition-transform duration-[1400ms] ease-soft group-hover:scale-[1.04]"
                  />
                </span>
                <span className="mt-5 flex items-baseline justify-between gap-6 border-b border-ink/15 pb-5">
                  <span className="flex items-baseline gap-4">
                    <span className="label text-stone">{pad(i + 2)}</span>
                    <span className="font-serif text-[1.65rem] leading-tight md:text-[1.9rem]">{project.name}</span>
                  </span>
                  <span className="label shrink-0 text-stone">{project.location[lang]}</span>
                </span>
                <span className="label mt-4 inline-flex items-center gap-2 text-ink/60 transition-colors group-hover:text-ink">
                  {project.photos.length} {t.projects.photos}
                  <ArrowUpRight size={14} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {open && (
        <Lightbox
          photos={open.project.photos}
          start={open.start}
          title={`${open.project.name} — ${open.project.location[lang]}`}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
