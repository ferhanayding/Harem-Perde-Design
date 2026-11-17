import { useI18n } from "@/i18n";
import { site } from "@/data/site";
import { ArrowUpRight, Phone, WhatsApp } from "./Icons";

export default function Contact() {
  const { t } = useI18n();

  return (
    <section id="contact" aria-labelledby="contact-title" className="bg-ink text-linen">
      <div className="wrap py-24 md:py-36">
        <div data-reveal>
          <p className="label flex items-center gap-3 text-linen/55">
            <span>06</span>
            <span aria-hidden="true" className="h-px w-8 bg-current" />
            <span>{t.contact.label}</span>
          </p>
          <h2 id="contact-title" className="display mt-6 max-w-[15ch] text-[clamp(2.5rem,6.4vw,6rem)]">
            {t.contact.title}
          </h2>
          <p className="mt-8 max-w-lg text-[15px] leading-relaxed text-linen/70 md:text-base">{t.contact.text}</p>
          <div className="mt-12 flex flex-col gap-3 sm:flex-row">
            <a href={site.whatsapp} target="_blank" rel="noopener noreferrer" className="btn bg-linen text-ink hover:bg-paper">
              <WhatsApp size={16} /> {t.contact.whatsapp}
            </a>
            <a
              href={`tel:${site.phone}`}
              className="btn border border-linen/30 hover:border-linen hover:bg-linen hover:text-ink"
            >
              <Phone size={16} /> {t.contact.call}
            </a>
          </div>
        </div>

        <div className="mt-20 grid gap-12 border-t border-linen/15 pt-10 md:mt-28 md:grid-cols-3 md:gap-10" data-reveal>
          <div>
            <p className="label text-linen/50">{t.contact.addressLabel}</p>
            <address className="mt-4 max-w-[22ch] font-serif text-[1.45rem] not-italic leading-snug">
              {t.contact.address}
            </address>
            <a href={site.mapUrl} target="_blank" rel="noopener noreferrer" className="label link-line mt-6 text-linen/80">
              {t.contact.map} <ArrowUpRight size={14} />
            </a>
          </div>
          <div>
            <p className="label text-linen/50">{t.contact.phoneLabel}</p>
            <a href={`tel:${site.phone}`} className="mt-4 block font-serif text-[1.45rem] lining-nums tabular-nums hover:opacity-70">
              {site.phoneDisplay}
            </a>
          </div>
          <div>
            <p className="label text-linen/50">{t.contact.followLabel}</p>
            <a
              href={site.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 block font-serif text-[1.45rem] hover:opacity-70"
            >
              {site.instagramHandle}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
