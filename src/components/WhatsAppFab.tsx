import { useEffect, useState } from "react";
import { site } from "@/data/site";
import { useI18n } from "@/i18n";
import { WhatsApp } from "./Icons";

/** Floating WhatsApp shortcut: shown after the hero, hidden while the contact section is on screen. */
export default function WhatsAppFab() {
  const { t } = useI18n();
  const [pastHero, setPastHero] = useState(false);
  const [contactVisible, setContactVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > window.innerHeight * 0.8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const contact = document.getElementById("contact");
    const io = contact ? new IntersectionObserver(([e]) => setContactVisible(e.isIntersecting)) : null;
    if (contact && io) io.observe(contact);

    return () => {
      window.removeEventListener("scroll", onScroll);
      io?.disconnect();
    };
  }, []);

  const visible = pastHero && !contactVisible;

  return (
    <a
      href={site.whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.contact.whatsapp}
      tabIndex={visible ? 0 : -1}
      className={`fixed bottom-5 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-linen shadow-[0_8px_30px_rgba(30,26,23,0.25)] ring-1 ring-linen/20 transition-[opacity,transform] duration-500 ease-soft md:bottom-8 md:right-8 ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <WhatsApp size={22} />
    </a>
  );
}
