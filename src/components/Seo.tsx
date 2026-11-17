import Head from "next/head";
import { useI18n } from "@/i18n";
import { site } from "@/data/site";

const localBusiness = {
  "@context": "https://schema.org",
  "@type": "HomeGoodsStore",
  name: site.name,
  legalName: site.company,
  foundingDate: String(site.founded),
  telephone: site.phone,
  image: `${site.url}/og.jpg`,
  ...(site.url && { url: site.url }),
  sameAs: [site.instagram],
  address: {
    "@type": "PostalAddress",
    streetAddress: "Akademik Həsən Əliyev küçəsi 26",
    addressLocality: "Bakı",
    addressCountry: "AZ",
  },
  geo: { "@type": "GeoCoordinates", latitude: site.geo.lat, longitude: site.geo.lng },
};

export default function Seo({ title }: { title?: string }) {
  const { t, lang } = useI18n();
  const fullTitle = title ? `${title} — ${site.name}` : t.meta.title;

  return (
    <Head>
      <title>{fullTitle}</title>
      <meta name="description" content={t.meta.description} />
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={site.name} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={t.meta.description} />
      <meta property="og:image" content={`${site.url}/og.jpg`} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:locale" content={{ az: "az_AZ", en: "en_US", ru: "ru_RU", tr: "tr_TR" }[lang]} />
      <meta name="twitter:card" content="summary_large_image" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness) }}
      />
    </Head>
  );
}
