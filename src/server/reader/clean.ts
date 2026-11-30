import { fold, type Currency, type Kind } from "../../lib/pricing.ts";

/** Single spaces, no edges. */
export const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/** Folded words only: "S.NO" -> "s no", "FİYAT (USD)" -> "fiyat usd". */
export const key = (text: string) =>
  squash(
    fold(text)
      .replace(/[^\p{L}\p{N}%]+/gu, " ")
  );

/* ------------------------------------------------------------------ money */

export const MONEY_NUMBER = String.raw`\d{1,3}(?:[.\s]\d{3})+(?:,\d{1,2})?|\d{1,3}(?:,\d{3})+\.\d{1,2}|\d+(?:[.,]\d{1,2})?`;
export const MONEY_SIGN = String.raw`\$|€|₺|usd|eur|euro|try|tl|dolar`;
const MONEY = new RegExp(String.raw`^(${MONEY_SIGN})?\s*(${MONEY_NUMBER})\s*(${MONEY_SIGN})?$`, "i");

export type Money = { amount: number; currency: Currency | null; exact: boolean };

const CURRENCY: Record<string, Currency> = {
  $: "USD", usd: "USD", dolar: "USD", "€": "EUR", eur: "EUR", euro: "EUR", "₺": "TRY", try: "TRY", tl: "TRY",
};

export const currencyIn = (text: string): Currency | null => {
  const found = new RegExp(String.raw`[$€₺]|(?<![\p{L}])(?:usd|eur|euro|try|tl|dolar|dollar)(?![\p{L}])`, "iu").exec(fold(text));
  return found ? (CURRENCY[found[0]] ?? "USD") : null;
};

/** "1.086,75", "$10,44", "16.35   $", "13 $". `exact` is true with decimals or a currency: surely a price. */
export function money(text: string): Money | null {
  const m = MONEY.exec(squash(text));
  if (!m) return null;
  let digits = m[2].replace(/\s/g, "");
  if (digits.includes(",") && digits.includes("."))
    digits = digits.lastIndexOf(",") > digits.lastIndexOf(".") ? digits.replace(/\./g, "").replace(",", ".") : digits.replace(/,/g, "");
  else if (/^\d{1,3}(\.\d{3})+$/.test(digits)) digits = digits.replace(/\./g, "");
  else digits = digits.replace(",", ".");
  const amount = Number(digits);
  const sign = (m[1] ?? m[3])?.toLowerCase();
  if (!Number.isFinite(amount)) return null;
  return { amount, currency: sign ? CURRENCY[sign] : null, exact: !!sign || /[.,]\d{2}$/.test(m[2]) };
}

/* ------------------------------------------------------------------ measures */

export function centimetres(text: string): number | null {
  const m = /(\d{1,3}(?:[.,]\d+)?)\s*(cm|sm|см)(?![\p{L}])/iu.exec(text) ?? /^\s*(\d{2,3})\s*$/.exec(text);
  if (m) return Number(m[1].replace(",", "."));
  const metres = /^\s*([1-4][.,]\d{1,2})\s*(m|mt|metre)?\s*$/i.exec(text);
  return metres ? Math.round(Number(metres[1].replace(",", ".")) * 100) : null;
}

export function metres(text: string): number | null {
  const m = /^\s*(\d{1,3}(?:[.,]\d+)?)\s*(m|mt|mtr|metre|metr)?\.?\s*$/i.exec(text);
  return m ? Number(m[1].replace(",", ".")) : null;
}

/* ------------------------------------------------------------------ composition */

const MATERIALS: [label: string, words: string][] = [
  ["Polyester", "pes poly polyester ply poltesrer pl polyster полиэстер"],
  ["Pamuk", "co cot cotton pmk alg pamuk pambiq хлопок"],
  ["Keten", "li lin linen keten ketan лен"],
  ["Viskon", "vis visk viscose viskon viskoz vi cv вискоза"],
  ["Akrilik", "acr acry acrylic akrilik pan pac"],
  ["Yün", "wool woll yun"],
  ["Polipropilen", "pp"],
  ["Polyamid", "pa polyamid polyamide"],
  ["PVC", "pvc"],
  ["PU", "pu"],
  ["PC", "pc"],
  ["TPU", "tpu"],
  ["Rayon", "rayon"],
  ["Lurex", "lurex"],
  ["Sim", "sim"],
  ["Tencel", "tencel tnc"],
  ["Lyocell", "lyocell cly"],
  ["Tergal", "tergal"],
  ["Floş", "flos"],
  ["Tekstil", "textile"],
  ["Olefin", "olefin olf"],
  ["Repylene", "repylene"],
  ["Fancy", "fancy"],
  ["Blackout", "blackout"],
];
const MATERIAL = new Map(MATERIALS.flatMap(([label, words]) => words.split(" ").map((w) => [w, label] as const)));
const PHRASES: Record<string, string> = {
  "fancy pes": "Fancy polyester", "rec pes": "Geri dönüşüm polyester", "recycle pes": "Geri dönüşüm polyester",
  rpet: "Geri dönüşüm polyester", "r pet": "Geri dönüşüm polyester", "fr pes": "FR polyester", "p p": "Polipropilen",
  "polyester embroidery pes": "Polyester (nakışlı)",
};

/** "% 88 PES, % 12 COTTON" -> "%88 Polyester %12 Pamuk". Codes nobody can be sure of stay as printed. */
export function composition(raw: string): string {
  const text = squash(raw);
  if (!/%/.test(text)) return text;
  const parts = [
    ...text
      .replace(/%\s*%/g, "%")
      .replace(/(\d+)%\s*(?=\p{L})/gu, "%$1 ")
      .matchAll(/%\s*(\d+(?:[.,]\d+)?)?\s*([^%]*)/g),
  ];
  return parts
    .map(([, number, name]) => {
      const printed = name.replace(/^[\s,.\-–()]+|[\s,.\-–()]+$/g, "");
      const k = key(printed);
      const label = PHRASES[k] ?? MATERIAL.get(k) ?? printed;
      return number ? `%${number.replace(".", ",")} ${label}` : label;
    })
    .filter((part) => part.trim())
    .join(" ");
}

/** Sum of the printed percentages; null when there are none. */
export function compositionTotal(text: string): number | null {
  const numbers = [...text.matchAll(/%(\d+(?:,\d+)?)/g)].map((m) => Number(m[1].replace(",", ".")));
  return numbers.length ? numbers.reduce((a, b) => a + b, 0) : null;
}

/* ------------------------------------------------------------------ kinds and features */

const KIND_WORDS: [Kind, RegExp][] = [
  ["both", /curtains? upholstery|dosemelik ve perdelik|perdelik ve dosemelik/],
  ["piping", /\bbiye\b|\bpiping\b/],
  ["border", /\bborders?\b|\bbordur(e)?\b|\bserit\b|\btrim/],
  ["frill", /\bfarba|\bfarbela|\bflounce|\blounce\b|\bfrill/],
  ["tulle", /\btul\b|\btulle\b|\bnet curtain|\bsheer|\bтюль/],
  ["leather", /\bleather\b|\bderi\b|\bsuni deri\b/],
  ["outdoor", /\boutdoor\b|\bdis mekan\b/],
  ["upholstery", /\bupholstery\b|\bdosemelik\b|\buzluk\b/],
  ["curtain", /\bdrapes\b|perdelik kumas|\bfon\b|\bkumas\b|^drapery$|\bblackout\b|\bdimout\b/],
  ["drapery", /\bdrapery\b|\bperdelik\b|\bcurtains?\b/],
  ["fabric", /\bfabrics?\b|\bparca\b/],
];

export function kindOf(text: string): Kind {
  const k = key(text);
  // "Leather and fabric price list": the sections inside say which is which.
  if (/\bleather\b|\bderi\b/.test(k) && /\bfabrics?\b|\bkumas\b/.test(k)) return "fabric";
  return KIND_WORDS.find(([, words]) => words.test(k))?.[0] ?? "";
}

const FEATURES: [label: string, words: RegExp][] = [
  ["Nakışlı", /\bnakisli\b|\bembroider/], ["Brode", /\bbrode\b/], ["Örme", /\borme\b/], ["Keten", /\bketen\b/],
  ["Baskılı", /\bbaskili\b/], ["Kurşunlu", /\bkursunlu\b/], ["Degrade", /\bdegrade\b/], ["Damask", /\bdamask\b/],
  ["Şönil", /\bsonil\b/], ["Pamuklu", /\bpamuklu\b/], ["Saten", /\bsaten\b/], ["Krep", /\bkrep\b/], ["Organze", /\borganze\b/],
  ["Dekoratif", /\bdekoratif\b/], ["Kesme", /\bkesme\b/], ["Etek", /\betek\b/], ["Blackout", /\bblackout\b|\bb out\b/],
  ["Dimout", /\bdim ?out\b/], ["Metalik", /\bmetalik\b/], ["Simli", /\bsimli\b/], ["Düz", /\bduz\b/],
  ["Kadife", /\bvelvet\b|\bkadife\b/], ["Teflon", /\bteflon\b/],
];
export const featuresIn = (text: string) => FEATURES.filter(([, words]) => words.test(key(text))).map(([label]) => label);

/** Marks under headings such as Teflon or FR, and the abbreviations factories put behind names. */
export const FLAGS: [label: string, words: RegExp][] = [
  ["Su itici, kolay temizlenir", /^(teflon|wp|water.*|su itici|stain.*)$/],
  ["Evcil hayvanlara uygun", /^(pet|pets|pet friendly)$/],
  ["Yanmaz (FR)", /^(fr|flame.*|yanmaz|fire.*)$/],
  ["Işığa dayanıklı", /^(light|uv|isik|light ?fast.*)$/],
];
export const flagLabel = (heading: string) => FLAGS.find(([, words]) => words.test(key(heading)))?.[0] ?? null;

export const isLimited = (text: string) =>
  /\blimited\b|\bstocks? last\b|\bdiscounted\b|stokla(rla)? s[iı]?n[iı]?rl|\bstok sonu\b/.test(key(text));

const COUNTRIES: Record<string, string> = {
  italy: "İtalya", spain: "İspanya", belgium: "Belçika", germany: "Almanya", france: "Fransa", india: "Hindistan",
  china: "Çin", turkey: "Türkiye", turkiye: "Türkiye", poland: "Polonya", portugal: "Portekiz", korea: "Kore",
};
export const countryIn = (text: string) => {
  const word = key(text.replace(/\d+(?:[.,]\d+)?\s*cm/i, " "));
  return COUNTRIES[word] ?? null;
};
