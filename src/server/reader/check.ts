/**
 * A second count, made from the bare text of the file and not from the table that was found in it:
 * every price printed in the file has to turn up in a product. What does not is shown to people.
 */
import { centimetres, money, MONEY_NUMBER, MONEY_SIGN, squash } from "./clean.ts";
import type { Source } from "./grid.ts";
import type { Currency } from "../../lib/pricing.ts";
import type { ProductInput } from "../products.ts";

/** A line of the file that did not become a product, or not with all of its prices. */
export type Leftover = {
  page: number;
  parts: string[];
  /** Its prices that were not taken; empty for a line of words only. */
  prices: number[];
  /** No price, but it has a width or a composition like a product. */
  likely: boolean;
  /** Someone has added it as a product or said that it is not one. */
  done?: boolean;
};

export type Check = {
  /** Prices printed in the file, and how many of them were taken. */
  prices: number;
  taken: number;
  /** The counts are of lines: the file's prices cannot be told from other numbers by their look. */
  lines: boolean;
  leftovers: Leftover[];
  /** Pages that have nothing to read: pictures or scans. */
  blankPages: number[];
};

const TOKEN = new RegExp(
  String.raw`(?<![\p{L}\d.,/:%×*-])(${MONEY_SIGN})?\s*(${MONEY_NUMBER})\s*(${MONEY_SIGN})?(?![\p{L}\d]|[.,/:×*]\d|\s*(?:cm|mm|sm|gr|g|kg|mt?|%)(?![\p{L}]))`,
  "giu"
);

/** Readings of one printed price: "140 106,75" may be one number or two. */
type Printed = number[];

/** Prices in one line. `loose`: the file prints whole numbers, so the last number of a line is its price. */
function printedPrices(parts: string[], loose: boolean): Printed[] {
  const found: Printed[] = [];
  parts.forEach((part, i) => {
    const text = squash(part);
    const alone = money(text);
    // "13" and "$" drawn apart.
    if (alone && !alone.exact && /^[$€₺]$/.test(squash(parts[i + 1] ?? ""))) return void found.push([alone.amount]);
    for (const m of text.matchAll(TOKEN)) {
      const whole = money(m[0]);
      if (!whole?.exact) continue;
      const last = /\s/.test(m[2]) ? money(`${m[2].split(/\s/).at(-1)}`) : null;
      found.push(last ? [whole.amount, last.amount] : [whole.amount]);
    }
  });
  if (!found.length && loose && parts.length > 1 && parts.some((p) => /\p{L}{2}/u.test(p))) {
    const last = money(parts.at(-1)!);
    if (last) found.push([last.amount]);
  }
  return found;
}

/** Everything a product says in numbers. */
function pricesOf(p: ProductInput): number[] {
  const words = [p.note, p.features, p.name, p.code, p.composition, ...Object.values(p.extra)];
  const written = printedPrices(words.flatMap((w) => w.split(/[;·]|fiyatı|yazıyor/)), false).flat();
  const total = p.rollPrice !== null && p.rollM !== null ? [p.rollPrice * p.rollM] : [];
  return [p.price, p.rollPrice, ...total, ...written].filter((n) => n !== null);
}

/** More than this and the columns are wrong, not single lines. */
const MOST = 300;

const same = (a: number, b: number) => Math.abs(a - b) < 0.006;

/** `rows`: what became of each line of the file that was taken for a product. */
export type ReadRow = {
  /** Index of the line in the file. */
  line: number;
  product: ProductInput | null;
  /** Text of columns people chose to leave out. */
  leftOut: string[];
};

export function checkReading(source: Source[], pages: number, rows: ReadRow[], spreadsheet: boolean): Check {
  const exact = source.reduce((sum, s) => sum + printedPrices(s.parts, false).length, 0);
  const loose = exact < 3;
  // A spreadsheet stores 13.00 as 13.
  const lines = loose || spreadsheet;

  // A cell that wraps onto a second line belongs to the line it continues.
  const groups = new Map<number, Source[]>();
  source.forEach((s, i) => {
    const main = s.row ?? i;
    groups.set(main, [...(groups.get(main) ?? []), s]);
  });
  const byLine = new Map<number, ReadRow[]>();
  for (const r of rows) byLine.set(r.line, [...(byLine.get(r.line) ?? []), r]);

  // Headings and footers that stand on several pages are not products.
  const repeated = new Map<string, Set<number>>();
  const words = (list: Source[]) => squash(list.flatMap((s) => s.parts).join("  "));
  for (const list of groups.values()) {
    const text = words(list).replace(/\d/g, "");
    repeated.set(text, (repeated.get(text) ?? new Set()).add(list[0].page));
  }

  const check: Check = { prices: 0, taken: 0, lines, leftovers: [], blankPages: [] };
  const pricedPages = new Set(source.filter((s) => s.use === "row").map((s) => s.page));
  for (const [line, list] of groups) {
    const [main] = list;
    if (main.use === "heading") continue;
    const read = byLine.get(line) ?? [];
    const printed = list.flatMap((s) => printedPrices(s.parts, loose && main.use === "row"));
    const pool = [...read.flatMap((r) => (r.product ? pricesOf(r.product) : [])), ...printedPrices(read.flatMap((r) => r.leftOut), false).flat()];
    const missed = printed.filter((readings) => {
      const at = pool.findIndex((n) => readings.some((v) => same(v, n)));
      if (at >= 0) pool.splice(at, 1);
      return at < 0;
    });
    const text = words(list);
    const parts = list.flatMap((s) => s.parts);
    const lost = !read.some((r) => r.product);
    if (!lines) {
      check.prices += printed.length;
      check.taken += printed.length - missed.length;
    } else if (main.use === "row" && parts.some(money)) {
      check.prices++;
      if (!lost && !missed.length) check.taken++;
    }

    // Letters of the alphabet between products, and what stands on several pages.
    const furniture = (repeated.get(text.replace(/\d/g, ""))?.size ?? 0) > 1 || (text.match(/[\p{L}\d]/gu)?.length ?? 0) < 3;
    // A line of words counts only where products stand, so cover pages and terms are not listed.
    if (missed.length || (lost && main.use !== "title" && !furniture && pricedPages.has(main.page)))
      check.leftovers.push({
        page: main.page,
        parts: parts.slice(0, 12).map((p) => p.slice(0, 200)),
        prices: missed.map((m) => m.at(-1)!),
        likely: parts.length > 1 && parts.some((p) => /\d\s*(cm|sm)(?!\p{L})|%\s*\d|\d\s*%/iu.test(p)),
      });
  }
  check.leftovers = check.leftovers.slice(0, MOST);
  const filled = new Set(source.map((s) => s.page));
  for (let p = 1; p <= pages; p++) if (!filled.has(p)) check.blankPages.push(p);
  return check;
}

/** The product a left-over line would be; people check it afterwards. */
export function productFrom(line: Leftover, currency: Currency): ProductInput {
  const name = line.parts.find((p) => /\p{L}{2}/u.test(p) && !money(p) && !/^\d+([.,]\d+)?\s*(cm|sm|m|mt)\.?$/i.test(p)) ?? "";
  const bare = squash(name.replace(TOKEN, (found) => (money(found)?.exact ? " " : found)));
  return {
    page: line.page, code: "", name: bare.slice(0, 300), kind: "", composition: "", features: "", extra: {},
    widthCm: line.parts.map((p) => (/cm|sm/i.test(p) ? centimetres(p) : null)).find((n) => n !== null) ?? null,
    rollM: null, currency, unit: "m", price: line.prices[0] ?? null, rollPrice: line.prices[1] ?? null, rollBasis: "m",
    note: "", unsure: true,
  };
}

/** True when a product's price is nowhere in its own line of the file. */
export function unprinted(product: ProductInput, parts: string[]): boolean {
  const numbers = parts.flatMap((p) => {
    const text = squash(p);
    const spaced = [...text.matchAll(new RegExp(MONEY_NUMBER, "g"))].flatMap((m) => [m[0], ...m[0].split(/\s/)]);
    return [...spaced, text].flatMap((t) => money(t)?.amount ?? []);
  });
  return [product.price, product.rollPrice].some((n) => n !== null && !numbers.some((v) => same(v, n)));
}
