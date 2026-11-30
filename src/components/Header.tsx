import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { site } from "@/data/site";
import Logo from "./Logo";
import LangSwitch from "./LangSwitch";
import { Close, Dashboard, Phone, WhatsApp } from "./Icons";

export const NAV = ["projects", "collection", "about", "contact"] as const;

export default function Header() {
  const { t } = useI18n();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);

  // Transparent over the hero, solid once the hero has scrolled away (or on pages without one).
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const hero = document.getElementById("top");
      setSolid(!hero || window.scrollY > hero.offsetHeight - 96);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    firstLink.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      menuButton.current?.focus();
    };
  }, [open]);

  const tone = solid ? "bg-linen/95 text-ink border-ink/10 backdrop-blur-sm" : "bg-transparent text-linen border-transparent";

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 border-b transition-[background-color,color,border-color] duration-500 ${tone}`}
      >
        <div className="wrap flex h-[var(--header-h)] items-center justify-between gap-8">
          <Link href="/#top" aria-label={site.name} className="shrink-0">
            <Logo className="h-[18px] w-auto md:h-5" />
          </Link>

          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center gap-9 xl:gap-12">
              {NAV.map((id) => (
                <li key={id}>
                  <a href={`/#${id}`} className="label nav-line">
                    {t.nav[id]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-3 md:gap-5">
            <div className="hidden lg:block">
              <LangSwitch />
            </div>
            {/* A plain link: the panel is a separate app, and visitors should not preload it. */}
            <a
              href="/dashboard"
              rel="nofollow"
              aria-label={t.nav.panel}
              title={t.nav.panel}
              className="flex h-11 w-11 items-center justify-center border border-current"
            >
              <Dashboard size={22} strokeWidth={1.8} />
            </a>
            <button
              ref={menuButton}
              type="button"
              className="label -mr-2 flex h-11 items-center gap-3 px-2 lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen(true)}
            >
              {t.nav.menu}
              <span aria-hidden="true" className="flex w-6 flex-col gap-[5px]">
                <span className="h-px w-full bg-current" />
                <span className="h-px w-2/3 self-end bg-current" />
              </span>
            </button>
          </div>
        </div>
      </header>

      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label={t.nav.menu}
        inert={!open}
        className={`fixed inset-0 z-50 flex flex-col bg-ink text-linen transition-[opacity,visibility] duration-500 lg:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <div className="wrap flex h-[var(--header-h)] shrink-0 items-center justify-between">
          <Logo className="h-[18px] w-auto" />
          <button type="button" onClick={() => setOpen(false)} className="label -mr-2 flex h-11 items-center gap-3 px-2">
            {t.nav.close}
            <Close size={20} />
          </button>
        </div>

        <nav aria-label="Mobile" className="wrap flex flex-1 flex-col justify-center">
          <ul className="space-y-1">
            {NAV.map((id, i) => (
              <li
                key={id}
                className={`transition-[opacity,transform] duration-700 ease-soft ${
                  open ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
                }`}
                style={{ transitionDelay: open ? `${120 + i * 60}ms` : "0ms" }}
              >
                <a
                  ref={i === 0 ? firstLink : undefined}
                  href={`/#${id}`}
                  onClick={() => setOpen(false)}
                  className="flex items-baseline gap-5 py-2"
                >
                  <span className="label w-6 text-linen/40">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-serif text-[2.6rem] font-light leading-tight">{t.nav[id]}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="wrap shrink-0 space-y-6 border-t border-linen/15 py-8">
          <div className="flex flex-wrap gap-3">
            <a href={site.whatsapp} target="_blank" rel="noopener noreferrer" className="btn flex-1 bg-linen px-4 text-ink">
              <WhatsApp size={16} /> WhatsApp
            </a>
            <a href={`tel:${site.phone}`} className="btn flex-1 border border-linen/30 px-4">
              <Phone size={16} /> {t.contact.call}
            </a>
          </div>
          <LangSwitch className="-ml-1.5" />
        </div>
      </div>
    </>
  );
}
