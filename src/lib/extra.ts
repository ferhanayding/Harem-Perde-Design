import { fold } from "./pricing.ts";

/** Columns a factory prints that the panel has no field for, e.g. { "Martindale": "30.000" }. */
export type Extra = Record<string, string>;

const SEPARATOR = " · ";

/** One line for the editor: "Martindale: 30.000 · Yıkama: 30°". */
export const formatExtra = (extra: Extra) =>
  Object.entries(extra)
    .map(([label, value]) => `${label}: ${value}`)
    .join(SEPARATOR);

/** Reads that line back. Parts without a label are dropped, because a column needs a heading. */
export function parseExtra(line: string): Extra {
  const pairs = line.split("·").flatMap((part) => {
    const colon = part.indexOf(":");
    const label = part.slice(0, colon).trim();
    const value = part.slice(colon + 1).trim();
    return colon > 0 && label && value ? [[label, value]] : [];
  });
  return Object.fromEntries(pairs);
}

const MONEY =
  /[$€₺₼]|\b(usd|eur|euro|try|tl|azn|manat|dolar|dollar|lira)\b|fiyat|qiymet|price|цена|стоимость|maliyet|maya deyeri|iskonto|indirim|discount|endirim|скидка|pesin|vade|tutar/;

const looksLikePrice = (text: string) => MONEY.test(fold(text));

/** Staff never see costs, so anything that looks like one stays with the admins. */
export const withoutPrices = (extra: Extra): Extra =>
  Object.fromEntries(Object.entries(extra).filter(([label, value]) => !looksLikePrice(label) && !looksLikePrice(value)));
