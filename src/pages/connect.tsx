import Link from "next/link";
import type { ReactNode } from "react";
import type { PageWithOptions } from "./_app";
import Seo from "@/components/Seo";
import Logo from "@/components/Logo";
import LangSwitch from "@/components/LangSwitch";
import { ArrowRight, ArrowUpRight, Instagram, Phone, Pin, WhatsApp } from "@/components/Icons";
import { useI18n } from "@/i18n";
import { site } from "@/data/site";

/** Link-in-bio page used from Instagram. */
const Connect: PageWithOptions = () => {
  const { t } = useI18n();

  const links: { href: string; label: string; icon: ReactNode; external?: boolean }[] = [
    { href: site.whatsapp, label: t.contact.whatsapp, icon: <WhatsApp size={18} />, external: true },
    { href: `tel:${site.phone}`, label: `${t.contact.call} · ${site.phoneDisplay}`, icon: <Phone size={18} /> },
    { href: site.instagram, label: site.instagramHandle, icon: <Instagram size={18} />, external: true },
    { href: site.mapUrl, label: t.contact.map, icon: <Pin size={18} />, external: true },
  ];

  return (
    <main className="flex min-h-[100svh] flex-col bg-ink px-5 text-linen">
      <Seo title={t.nav.contact} />
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-16">
        <Logo variant="full" className="mx-auto h-14 w-auto" />
        <p className="label mt-8 text-center text-linen/55">{t.connect.subtitle}</p>

        <ul className="mt-12 border-t border-linen/15">
          {links.map((link) => (
            <li key={link.href} className="border-b border-linen/15">
              <a
                href={link.href}
                {...(link.external && { target: "_blank", rel: "noopener noreferrer" })}
                className="group flex items-center gap-4 py-5 transition-colors hover:text-white"
              >
                <span className="text-linen/70">{link.icon}</span>
                <span className="flex-1 text-[15px]">{link.label}</span>
                <ArrowUpRight size={16} className="text-linen/40 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            </li>
          ))}
        </ul>

        <Link href="/" className="btn mt-10 bg-linen text-ink hover:bg-paper">
          {t.connect.site} <ArrowRight size={14} />
        </Link>
      </div>
      <div className="flex justify-center pb-8">
        <LangSwitch />
      </div>
    </main>
  );
};

Connect.standalone = true;
export default Connect;
