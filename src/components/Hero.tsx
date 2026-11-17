import { useEffect, useState } from "react";
import { useI18n } from "@/i18n";
import { delay } from "@/lib/reveal";

type NetworkInformation = { saveData?: boolean };

export default function Hero() {
  const { t } = useI18n();
  const [video, setVideo] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  // The poster image is the LCP element; the video is added after hydration and fades in once it plays.
  useEffect(() => {
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: NetworkInformation }).connection?.saveData;
    if (reduceMotion || saveData) return;
    setVideo(matchMedia("(max-width: 767px)").matches ? "/videos/hero-mobile.mp4" : "/videos/hero-desktop.mp4");
  }, []);

  return (
    <section id="top" className="relative h-[100svh] min-h-[600px] overflow-hidden bg-ink text-linen">
      <picture>
        <source media="(max-width: 767px)" srcSet="/images/hero-mobile.webp" />
        <img
          src="/images/hero-desktop.webp"
          alt=""
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>

      {video && (
        <video
          src={video}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
          onPlaying={() => setPlaying(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            playing ? "opacity-100" : "opacity-0"
          }`}
        />
      )}

      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-ink/45" />

      <div className="wrap relative flex h-full flex-col justify-end pb-12 md:pb-20">
        <p className="label text-linen/75" data-reveal>
          {t.hero.eyebrow}
        </p>
        <h1
          className="display mt-5 max-w-[14ch] text-[clamp(2.75rem,7.4vw,7rem)]"
          data-reveal
          style={delay(80)}
        >
          {t.hero.title}
        </h1>
        <div
          className="mt-8 flex flex-col gap-8 md:mt-10 md:flex-row md:items-end md:justify-between"
          data-reveal
          style={delay(160)}
        >
          <p className="max-w-md text-[15px] leading-relaxed text-linen/80 md:text-base">{t.hero.text}</p>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
            <a href="#projects" className="btn bg-linen text-ink hover:bg-paper">
              {t.hero.primary}
            </a>
            <a href="#contact" className="label link-line text-linen">
              {t.hero.secondary}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
