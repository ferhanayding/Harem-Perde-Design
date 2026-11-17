import type { ReactNode } from "react";
import { useRouter } from "next/router";
import { useI18n } from "@/i18n";
import { useReveal } from "@/lib/reveal";
import Header from "./Header";
import Footer from "./Footer";
import WhatsAppFab from "./WhatsAppFab";

export default function Layout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { asPath } = useRouter();
  useReveal(asPath);

  return (
    <>
      <a
        href="#main"
        className="label sr-only z-[70] bg-ink px-4 py-3 text-linen focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t.nav.skip}
      </a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <WhatsAppFab />
    </>
  );
}
