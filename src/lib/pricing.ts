/** Price maths shared by the server (staff view) and the browser (admin live preview). */

export const CURRENCIES = ["USD", "EUR", "TRY"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const SIGN: Record<Currency, string> = { USD: "$", EUR: "€", TRY: "TL" };
/** Manat for one unit of each currency. */
export type Rates = Record<Currency, number>;

/** What a product is. Order is the order of the filters. */
export const KINDS = [
  "curtain", "tulle", "drapery", "both", "upholstery", "fabric", "outdoor", "leather", "border", "piping", "frill",
] as const;
export type Kind = (typeof KINDS)[number] | "";

export type PriceUnit = "m" | "m2" | "pcs";
export type SaleUnit = PriceUnit | "roll";
/** What the listed roll price means: one metre when a full roll is bought, or the whole roll. */
export type RollBasis = "m" | "roll";
/** Which list price sales are based on when a product has both. */
export type Basis = "cut" | "roll";

export type Priced = {
  currency: Currency;
  unit: PriceUnit;
  price: number | null;
  rollPrice: number | null;
  rollBasis: RollBasis;
  rollM: number | null;
  widthCm: number | null;
};

export type Base = {
  amount: number;
  unit: SaleUnit;
  /** Set when the metre price was calculated instead of printed in the price list. */
  from?: "roll" | "m2";
};

const positive = (n: number | null): n is number => n !== null && Number.isFinite(n) && n > 0;

function fromCut(p: Priced): Base | null {
  if (!positive(p.price)) return null;
  if (p.unit === "m2" && positive(p.widthCm)) return { amount: (p.price * p.widthCm) / 100, unit: "m", from: "m2" };
  return { amount: p.price, unit: p.unit };
}

function fromRoll(p: Priced): Base | null {
  if (!positive(p.rollPrice)) return null;
  if (p.rollBasis === "m") return { amount: p.rollPrice, unit: "m" };
  if (positive(p.rollM)) return { amount: p.rollPrice / p.rollM, unit: "m", from: "roll" };
  return { amount: p.rollPrice, unit: "roll" };
}

/** The cost a sale is based on, in the list's own currency; falls back to the other price if one is missing. */
export const baseCost = (p: Priced, basis: Basis): Base | null =>
  basis === "cut" ? (fromCut(p) ?? fromRoll(p)) : (fromRoll(p) ?? fromCut(p));

// Going through a fixed-digit string keeps values such as 1.005 from rounding down because of binary floats.
export const round2 = (n: number) => Math.round(Number((n * 100).toFixed(8))) / 100;

export const toAzn = (amount: number, rate: number) => round2(amount * rate);
export const salePrice = (amount: number, rate: number, multiplier: number) => round2(amount * rate * multiplier);

/** A raise (+) or discount (-) on sale prices, for one company or, with null, for all of them. */
export type PriceChange = { supplierId: number | null; percent: number };

export const changeFactor = (changes: PriceChange[], supplierId: number) =>
  changes
    .filter((c) => c.supplierId === null || c.supplierId === supplierId)
    .reduce((factor, c) => factor * (1 + c.percent / 100), 1);

/** Reads what people type: "2,5", "2.5", "1 250,40". Returns null for anything that is not a number. */
export function parseNumber(input: string): number | null {
  const text = input.replace(/\s/g, "");
  if (!text) return null;
  // With both separators present, the last one is the decimal mark.
  const normalised =
    text.includes(",") && text.includes(".")
      ? text.lastIndexOf(",") > text.lastIndexOf(".")
        ? text.replace(/\./g, "").replace(",", ".")
        : text.replace(/,/g, "")
      : text.replace(",", ".");
  if (!/^\d*\.?\d+$|^\d+\.$/.test(normalised)) return null;
  const n = Number(normalised);
  return Number.isFinite(n) ? n : null;
}

// Fixed formatting (no Intl) so server and browser always render the same text.
export function formatNumber(n: number, digits = 2): string {
  const [int, frac] = Math.abs(n).toFixed(digits).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${n < 0 ? "-" : ""}${grouped}${frac ? `,${frac}` : ""}`;
}

/** Up to `digits` decimals, without trailing zeros: 280, 1,7, 2,55. */
export function formatPlain(n: number, digits = 4): string {
  return String(Number(n.toFixed(digits))).replace(".", ",");
}

export const formatMoney = (n: number, currency: Currency) => `${formatNumber(n)} ${SIGN[currency]}`;

/** Lower-cases and strips accents, so "PƏRDƏ" and "perde" find each other. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ı/g, "i") // dotless i
    .replace(/ə/g, "e"); // schwa
}
