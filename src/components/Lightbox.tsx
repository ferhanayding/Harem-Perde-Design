import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n";
import type { Photo } from "@/data/media";
import { ArrowLeft, ArrowRight, Close } from "./Icons";

type Props = {
  photos: Photo[];
  start?: number;
  title: string;
  onClose: () => void;
};

export default function Lightbox({ photos, start = 0, title, onClose }: Props) {
  const { t } = useI18n();
  const [index, setIndex] = useState(start);
  const count = photos.length;
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const touchX = useRef<number | null>(null);
  onCloseRef.current = onClose;

  const go = useCallback((step: number) => setIndex((i) => (i + step + count) % count), [count]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [go]);

  const photo = photos[index];
  const neighbours = [photos[(index + 1) % count], photos[(index - 1 + count) % count]];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[60] flex flex-col bg-ink/[0.97] text-linen"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <div className="wrap flex h-[var(--header-h)] shrink-0 items-center justify-between gap-6">
        <p className="label truncate text-linen/70">{title}</p>
        <div className="flex items-center gap-6">
          <span className="label tabular-nums text-linen/50" aria-live="polite">
            {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={t.lightbox.close} className="-mr-2 p-2">
            <Close size={22} />
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <Image
          key={photo.src}
          src={photo.src}
          alt={`${title} — ${index + 1}`}
          fill
          sizes="100vw"
          priority
          className="object-contain px-0 py-2 sm:px-20 md:px-24"
          onClick={(e) => e.stopPropagation()}
        />
        {/* Warm the cache for the neighbours */}
        {count > 1 && (
          <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-hidden opacity-0">
            {neighbours.map((p) => (
              <Image key={p.src} src={p.src} alt="" fill sizes="100vw" loading="eager" />
            ))}
          </div>
        )}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t.lightbox.prev}
              className="absolute left-3 top-1/2 hidden h-14 w-14 -translate-y-1/2 items-center justify-center border border-linen/20 transition-colors hover:bg-linen hover:text-ink sm:flex md:left-6"
            >
              <ArrowLeft />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t.lightbox.next}
              className="absolute right-3 top-1/2 hidden h-14 w-14 -translate-y-1/2 items-center justify-center border border-linen/20 transition-colors hover:bg-linen hover:text-ink sm:flex md:right-6"
            >
              <ArrowRight />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex shrink-0 justify-center gap-3 py-5 sm:hidden">
          <button type="button" onClick={() => go(-1)} aria-label={t.lightbox.prev} className="flex h-12 w-12 items-center justify-center border border-linen/20">
            <ArrowLeft />
          </button>
          <button type="button" onClick={() => go(1)} aria-label={t.lightbox.next} className="flex h-12 w-12 items-center justify-center border border-linen/20">
            <ArrowRight />
          </button>
        </div>
      )}
    </div>,
    document.body
  );
}
