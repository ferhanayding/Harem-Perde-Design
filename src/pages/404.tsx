import Link from "next/link";
import Seo from "@/components/Seo";
import { ArrowRight } from "@/components/Icons";
import { useI18n } from "@/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <section className="bg-linen">
      <Seo title="404" />
      <div className="wrap flex min-h-[80svh] flex-col justify-center pb-20 pt-[calc(var(--header-h)+5rem)]">
        <p className="label text-stone">404</p>
        <h1 className="display mt-6 max-w-[16ch] text-[clamp(2.5rem,6vw,5.5rem)]">{t.notFound.title}</h1>
        <Link href="/" className="label link-line mt-10 self-start">
          {t.notFound.home} <ArrowRight size={14} />
        </Link>
      </div>
    </section>
  );
}
