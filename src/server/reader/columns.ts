import { centimetres, composition, compositionTotal, countryIn, currencyIn, featuresIn, flagLabel, FLAGS, isLimited, key, kindOf, metres, money, squash } from "./clean.ts";
import type { Table } from "./grid.ts";
import { fold, type Currency, type Kind } from "../../lib/pricing.ts";
import type { ProductInput } from "../products.ts";

/** What a column holds. `flag` is a mark (icon or blank) under a heading such as Teflon; `total` is a roll's full price. */
export const ROLES = [
  "ignore", "name", "code", "kind", "composition", "features", "width", "rollM", "price", "roll", "total", "normal",
  "note", "extra", "flag",
] as const;
export type Role = (typeof ROLES)[number];

type Column = { header: string; values: string[]; filled: string[]; share: number };

const share = (values: string[], test: (v: string) => unknown) =>
  values.length ? values.filter((v) => test(v)).length / values.length : 0;

const NAME = /^(name|product|product name|urun adi|urun|kalite adi|kalite|desen|model|article|artikul|mal adi|mehsul|наименование|название|артикул)$/;

function headerRole(header: string): Role | null {
  const h = key(header);
  if (!h) return null;
  if (/^(no|s no|sno|sira no|sira|nr|n)$/.test(h)) return "ignore";
  if (/gramaj|weight|agirlik|^gr/.test(h)) return "ignore";
  if (NAME.test(h)) return "name";
  if (/^(code|kod|urun kodu|ref|article no)$/.test(h)) return "code";
  if (/^(width|en|en cm|eni|genislik|ширина)$/.test(h)) return "width";
  if (/composition|kompozisyon|icerik|karisim|terkib|состав/.test(h)) return "composition";
  if (/^(type|cins|urun cinsi|tur|kategori|category|nov)$/.test(h)) return "kind";
  if (/roll m|top m|topun metresi|metraj/.test(h)) return "rollM";
  if (/vade|kredi|taksit/.test(h)) return "note";
  if (/discount|indirim|endirim/.test(h)) return "price";
  if (/^(top|top price|top fiyati|roll|roll price|rulon)$/.test(h)) return "roll";
  if (/price|fiyat|qiymet|цена|kesim|pesin/.test(h)) return "price";
  if (/^(notes|note|not|aciklama)$/.test(h)) return "note";
  if (flagLabel(h)) return "flag";
  return null;
}

/** Guesses every column's role from its heading and, above all, from what stands in it. */
export function guessRoles(table: Table): Role[] {
  const count = Math.max(table.header.length, ...table.rows.map((r) => r.cells.length));
  const columns: Column[] = Array.from({ length: count }, (_, i) => {
    const values = table.rows.map((r) => r.cells[i] ?? "");
    const filled = values.filter(Boolean);
    return { header: table.header[i] ?? "", values, filled, share: filled.length / Math.max(1, values.length) };
  });

  const roles = columns.map((c): Role => {
    const named = headerRole(c.header);
    if (!c.filled.length) return named === "flag" ? "flag" : "ignore";
    if (named === "ignore") return "ignore";
    if (named === "flag") return "flag";
    if (named === "name") return "name";
    const moneyShare = share(c.filled, (v) => money(v));
    const exactShare = share(c.filled, (v) => money(v)?.exact);
    if (share(c.filled, (v) => /gr\s*\/\s*m/i.test(v)) > 0.5) return "ignore";
    if (named === "rollM" && share(c.filled, metres) > 0.5) return "rollM";
    if (share(c.filled, (v) => /%\s*\d/.test(v) || /\d\s*%/.test(v)) > 0.3) return "composition";
    if (share(c.filled, (v) => v.length < 32 && /\d\s*cm\b/i.test(v)) > 0.5) return c.filled.some((v) => /%/.test(v)) ? "composition" : "width";
    if (named === "width" && share(c.filled, centimetres) > 0.5) return "width";
    if ((named === "price" || named === "roll") && moneyShare > 0.5) return named;
    if (moneyShare > 0.6 && exactShare > 0.6) return "price";
    if (!named && (/^(♦|yeni|new)/i.test(c.filled[0]) && share(c.filled, (v) => /yeni|new/i.test(v)) > 0.8)) return "ignore";
    if (isCounter(c.filled)) return "ignore";
    if (named === "kind" || (share(c.filled, (v) => kindOf(v)) > 0.8 && new Set(c.filled).size <= 8 && c.filled.length > 8)) return "kind";
    if (named === "note" && c.share < 0.25) return "ignore";
    if (named && named !== "price" && named !== "roll" && named !== "width" && named !== "rollM") return named;
    if (!named && share(c.filled, (v) => /price|fiyat|qiym/i.test(v)) > 0.8) return "note";
    // A column that says the same everywhere tells nothing.
    if (c.header) return c.share > 0.02 && new Set(c.filled).size > 1 ? "extra" : "ignore";
    return "features";
  });

  // No column is headed "name": the first one with mostly different texts.
  if (!roles.includes("name")) {
    let best = -1;
    columns.forEach((c, i) => {
      if (!["features", "extra", "code"].includes(roles[i]) || c.share < 0.6) return;
      if (best < 0 || new Set(c.filled).size > new Set(columns[best].filled).size * 1.3) best = i;
    });
    if (best >= 0) roles[best] = "name";
  }
  resolvePrices(columns, roles);
  return roles;
}

const isCounter = (values: string[]) => {
  const numbers = values.map((v) => /^[A-Z]?(\d{1,4})$/i.exec(v)?.[1]).filter((n) => n !== undefined).map(Number);
  if (numbers.length < values.length * 0.9 || numbers.length < 2) return false;
  const steps = numbers.slice(1).filter((n, i) => n - numbers[i] === 1 || n === 1).length;
  return steps >= (numbers.length - 1) * 0.7;
};

/** Sorts out lists with more than one price column. */
function resolvePrices(columns: Column[], roles: Role[]) {
  const at = (role: Role) => roles.flatMap((r, i) => (r === role ? [i] : []));
  const value = (i: number, row: number) => money(columns[i].values[row])?.amount ?? null;
  const rollM = at("rollM")[0];

  // "Roll total" = metre price x metres in the roll.
  if (rollM !== undefined) {
    for (const total of [...at("roll"), ...at("price")])
      for (const metre of at("price")) {
        if (metre === total || roles[total] === "total") continue;
        const rows = columns[total].values.map((_, r) => r).filter((r) => value(total, r) !== null && value(metre, r) !== null && metres(columns[rollM].values[r]));
        const fits = rows.filter((r) => Math.abs(value(metre, r)! * metres(columns[rollM].values[r])! - value(total, r)!) < 0.05);
        if (rows.length > 2 && fits.length > rows.length * 0.8) {
          roles[total] = "total";
          roles[metre] = "roll";
        }
      }
  }
  const prices = at("price");
  if (prices.length < 2) return;
  // Two products side by side are handled by splitColumns, not here.
  if (at("name").length > 1) return;
  const discounted = prices.find((i) => /discount|indirim|endirim/.test(key(columns[i].header)));
  if (discounted !== undefined) {
    for (const i of prices) if (i !== discounted) roles[i] = "normal";
    return;
  }
  const cut = prices.find((i) => /kesim|cut/.test(key(columns[i].header)));
  const keep = cut ?? prices[0];
  for (const i of prices) if (i !== keep) roles[i] = at("roll").length ? "note" : "roll";
}

/** Some pages print two or three lists next to each other; they become separate tables. */
export function splitColumns(table: Table): Table[] {
  const count = Math.max(table.header.length, ...table.rows.map((r) => r.cells.length));
  const column = (i: number) => table.rows.map((r) => r.cells[i] ?? "").filter(Boolean);
  const priced: number[] = [];
  const named: number[] = [];
  for (let i = 0; i < count; i++) {
    const filled = column(i);
    if (!filled.length) continue;
    if (share(filled, (v) => money(v)?.exact) > 0.7) priced.push(i);
    else if (!isCounter(filled) && share(filled, (v) => /\p{L}{2}/u.test(v)) > 0.7 && share(filled, (v) => /%|\bcm\b/i.test(v)) < 0.3) named.push(i);
  }
  // name price name price: every price must be followed by another name.
  if (priced.length < 2 || named.length < 2) return [table];
  const ends = priced.filter((p, n) => n === priced.length - 1 || named.some((i) => i > p && i < priced[n + 1]));
  if (ends.length < 2 || ends.length !== priced.length) return [table];
  return ends.map((end, n) => {
    const start = n ? ends[n - 1] + 1 : 0;
    return {
      title: table.title,
      header: table.header.slice(start, end + 1),
      rows: table.rows
        .map((r) => ({ ...r, cells: r.cells.slice(start, end + 1) }))
        .filter((r) => r.cells.some((c) => /\p{L}/u.test(c)) && r.cells.some((c) => money(c))),
    };
  });
}

/** Stands for a picture inside a cell. */
export const MARK = "✓";
/** A cell that says "no" in writing but has a picture over it. */
export const MAYBE = "?";
const MISSING = /^[\s\-–—.]*$/;

/** `kind`: what the file says its products are, for tables that do not say it themselves. */
export type ReadOptions = { roles: Role[]; currency: Currency | null; kind?: Kind };

/** Turns a table into products with the given column roles: one for each row, null where the row is not a product. */
export function toProducts(table: Table, { roles, currency, kind: fileKind }: ReadOptions): (ProductInput | null)[] {
  const at = (role: Role) => roles.flatMap((r, i) => (r === role ? [i] : []));
  const [name, code, kind, width, rollM, price, roll, normal, whole] = (
    ["name", "code", "kind", "width", "rollM", "price", "roll", "normal", "total"] as Role[]
  ).map((r) => at(r)[0]);
  const flags = at("flag");
  const titleKind = kindOf(table.title);
  const titleLimited = isLimited(table.title);

  return table.rows.map((row): ProductInput | null => {
    const cell = (i: number | undefined) => (i === undefined ? "" : (row.cells[i] ?? ""));
    const features: string[] = [];
    const notes: string[] = [];
    const extra: Record<string, string> = {};

    const named = readName(cell(name));
    let product = named.name;
    // A picture right next to a name means something, but only people can tell what.
    const marked = product.includes(MARK);
    if (marked) {
      product = squash(product.replaceAll(MARK, " "));
      notes.push("Dosyada adının yanında işaret var");
    }
    const widthCell = cell(width);
    const pricedWidth = /(\d{2,3})\s*cm\s*fiyat/.exec(fold(widthCell));
    if (pricedWidth) features.push(`Fiyat ${pricedWidth[1]} cm içindir`);
    let widthCm = centimetres(widthCell) ?? named.width;
    const country = widthCell ? countryIn(widthCell) : null;

    let parts = at("composition").map(cell).filter(Boolean).join(" ");
    if (/\blimited stocks?\b/i.test(parts)) {
      features.push("Stokla sınırlı");
      parts = parts.replace(/[-–]?\s*limited stocks?/i, "");
    }
    if (/in\s*-?\s*(door)?\s*(-|&|and)?\s*out\s*door/i.test(parts.replace(/İ/g, "I"))) {
      features.unshift("İç ve dış mekan");
      parts = parts.replace(/[-–\s]*[iIİ]n\s*-?\s*(door)?\s*(-|&|and)?\s*out\s*door/i, " ");
    }
    const lead = /^(?:en\s*:?\s*)?(\d{2,3}(?:[.,]\d+)?)\s*cm\.?(?:\s*-\s*(\d{2,3})\s*cm)?\s*\.?/i.exec(parts);
    if (lead) {
      widthCm ??= Number(lead[1].replace(",", "."));
      if (lead[2]) features.push(`En ${lead[1]}–${lead[2]} cm`);
      parts = parts.slice(lead[0].length);
    }
    const made = compositionCell(parts);
    const total = compositionTotal(made);
    if (total !== null && Math.abs(total - 100) > 2.5 && !made.includes(" / ")) notes.push(`Listede bileşim toplamı %${String(total).replace(".", ",")} yazıyor`);

    const unclear = flags.some((i) => cell(i) === MAYBE);
    if (unclear) notes.push("İşaretlerini dosyadan kontrol edin");
    for (const i of flags) if (!MISSING.test(cell(i)) && cell(i) !== MAYBE) addFlag(features, table.header[i], cell(i));
    features.push(...named.flags);
    for (const i of at("features")) if (!MISSING.test(cell(i))) features.push(tidyFeature(cell(i)));
    features.push(...named.features);
    if (country && country !== "Türkiye") features.push(`Menşe: ${country}`);
    if (titleLimited || isLimited(row.section) || named.limited) features.push("Stokla sınırlı");
    if (/discount|indirim|endirim/.test(key(row.section))) notes.push("İndirimli");
    for (const i of at("note")) if (!MISSING.test(cell(i))) notes.push(key(cell(i)) === "fixed price" ? "Sabit fiyat" : table.header[i] && money(cell(i)) ? `${table.header[i]}: ${cell(i)}` : cell(i));
    for (const i of at("extra")) if (!MISSING.test(cell(i)) && table.header[i]) extra[squash(table.header[i]).slice(0, 40)] = cell(i).slice(0, 200);

    const p = money(cell(price));
    const r = money(cell(roll));
    const n = money(cell(normal));
    if (n && p) notes.unshift(`İndirimli; normal fiyatı ${cell(normal)}`);
    const rollOnly = !p && !!r && price !== undefined;
    if (rollOnly) features.push("Yalnız top satılır");
    else if (!p && cell(price) && !MISSING.test(cell(price))) notes.push(cell(price));
    const w = money(cell(whole));
    const length = metres(cell(rollM));
    const misprint = !!w && !!r && !!length && Math.abs(r.amount * length - w.amount) > 0.05;
    if (misprint) notes.push(`Listede top tutarı ${cell(whole)} yazıyor; hesap tutmuyor`);
    if (!product && !cell(code)) return null;
    if (!p && !r && roles.includes("price") && !/\p{L}|\d/u.test(product)) return null;
    const piece = named.piece || features.some((f) => /^Pano\s*\d/i.test(f));
    if (piece && !/pano/i.test(product)) product += " PANO";
    const rowKind: Kind = kindOf(cell(kind)) || named.kind || kindOf(row.section) || titleKind || (fileKind ?? "");
    const odd = rowKind === "curtain" && /\btul\b/.test(key(product));
    if (odd) notes.push("Adında TÜL, cinsinde KUMAŞ yazıyor");

    return {
        page: row.page,
        code: squash(cell(code) || named.code).slice(0, 120),
        name: product.slice(0, 300),
        kind: rowKind,
        composition: made.slice(0, 300),
        features: [...new Set(features.filter(Boolean))].join(" · ").slice(0, 1000),
        extra,
        widthCm,
        rollM: metres(cell(rollM)),
        currency: p?.currency ?? r?.currency ?? currency ?? "USD",
        unit: piece ? "pcs" : "m",
        price: p?.amount ?? null,
        rollPrice: r?.amount ?? null,
        rollBasis: "m",
        note: notes.join("; ").slice(0, 300),
        unsure: marked || unclear || odd || misprint || !!pricedWidth || (!p && !r) || (total !== null && Math.abs(total - 100) > 2.5 && !made.includes(" / ")),
    };
  });
}

/** One product can have a composition per colour: "01 = ... 02 & 03 = ...". */
function compositionCell(text: string): string {
  if (!/\b0\d\s*(?:&\s*0\d\s*)?=/.test(text)) return composition(text.replace(/\((?:inherent|recycle)[^)]*\)/i, ""));
  return text
    .split(/(?<!&\s*)(?=\b0\d\s*(?:&\s*0\d\s*)?=)/)
    .filter((p) => p.trim())
    .map((p) => {
      const m = /^\s*(0\d(?:\s*&\s*0\d)?)\s*=\s*(.*)$/s.exec(p);
      return m ? `${m[1]}: ${composition(m[2])}` : composition(p);
    })
    .join(" / ");
}

function addFlag(features: string[], header: string, value: string) {
  const text = flagLabel(header);
  if (text && !/^(no|yok|hayir)$/.test(key(value))) features.push(text);
}

const tidyFeature = (text: string) => {
  const pano = /^pano\s*\(?\s*(\d)\s*m\s*\)?$/i.exec(squash(text));
  if (pano) return `Pano ${pano[1]} m`;
  const lower = squash(text).toLocaleLowerCase("tr");
  return lower.charAt(0).toLocaleUpperCase("tr") + lower.slice(1);
};

type Named = {
  name: string; code: string; kind: Kind; width: number | null; features: string[]; flags: string[]; limited: boolean; piece: boolean;
};

/** Factories pack a lot into the name: "ADRIANA 13269 KUMAŞ SERİSİ En : 300 cm ( Stoklarla Sınırlı )". */
export function readName(raw: string): Named {
  let text = squash(raw);
  const out: Named = { name: text, code: "", kind: "", width: null, features: [], flags: [], limited: false, piece: false };
  if (!text) return out;

  if (isLimited(text)) out.limited = true;
  text = text.replace(/\(\s*stoklarla[^)]*\)/i, " ").replace(/[-–]*\s*\(\s*(new|yeni)\s*\)/i, " ").replace(/\*\*+$/, "");
  const ask = /\*\s*(stok sorunuz|ask.*)$/i.exec(text);
  if (ask) {
    out.features.push("Stok sorulmalı");
    text = text.slice(0, ask.index);
  }
  text = text.replace(/\(([^()]{1,12})\)\s*$/, (whole, inside: string) => {
    const marks = inside.split("+").map((m) => FLAGS.find(([, words]) => words.test(key(m)))?.[0]);
    if (marks.every(Boolean)) {
      out.flags.push(...(marks as string[]));
      return " ";
    }
    if (/^[A-Z]{0,2}\d{3,}$/i.test(inside.trim())) {
      out.code = inside.trim();
      return " ";
    }
    return whole;
  });

  // Only lists that spell the width out inside the name describe the product there, too.
  const pano = /\(\s*(?:en\s*:?\s*)?(\d{2,3})\s*(?:cm)?\s*[*x×]\s*(?:boy\s*:?\s*)?(\d{2,3})\s*cm\s*\)/i.exec(text);
  const inName = pano ? null : /(?:\ben\s*:?|:)\s*(\d{2,3})\s*(?:cm)?\s*$/i.exec(text.trim());
  const described = pano ?? inName;
  if (described) {
    out.width = Number(described[1]);
    if (pano) {
      out.piece = true;
      out.features.push(`Pano ${pano[1]} × ${pano[2]} cm`);
    }
    const words = squash(text.slice(0, described.index).replace(/(^|\s)ser[iıİI]?s[iıİI](?=\s|$)/gi, " "));
    const k = key(words);
    out.kind = /\bfarbela\b|\bfarba\b/.test(k) ? "frill" : /\btul\b|\btergal\b|\bbrode\b/.test(k) ? "tulle" : /\bkumas\b|\bblackout\b|\bb out\b|\bpano\b/.test(k) ? "curtain" : "";
    out.features.push(...featuresIn(words).filter((f) => f !== "Düz" || !/\btergal\b/.test(k)));
    const typed = /\b(kumas|tul|farbela)\b/.test(k);
    const kept = words.split(" ").filter((w) => {
      const wk = key(w);
      return !/^(kumas|tul|farbela|pano|nakisli|brode|orme|keten|baskili|kursunlu|degrade|damask|sonil|pamuklu|krep|organze|dekoratif|kesme|etek|blackout|b out|metalik|simli|%|100|% 100)$/.test(wk) && !(wk === "saten" && typed) && !(wk === "duz" && !/\btergal\b/.test(k));
    });
    text = kept.length && /\p{L}{2}|\d/u.test(kept.join("")) ? kept.join(" ") : words;
    if (/\bblackout\b/.test(k) && /^(dimout|double)$/i.test(text)) text += " BLACKOUT";
    const coded = /^([^\d]+?)\s+((?:[A-Z]{1,3}[ -]?)?\d[\dA-Z]*(?:\s*[-&/]\s*\d+)*)$/.exec(text);
    if (coded) [text, out.code] = [coded[1].trim(), squash(coded[2])];
    if (pano && !/pano/i.test(text)) text += " PANO";
  } else {
    out.features.push(...featuresIn(text).filter((f) => ["Blackout", "Dimout", "Kadife", "Teflon"].includes(f)));
    const dashed = /^(\p{L}{4}[\p{L}\s]*|\p{L}[\p{L}\s]{4,})-([A-Z]{0,2}\d{3,}[A-Z]?)$/u.exec(squash(text));
    if (dashed && !out.code) [text, out.code] = [dashed[1], dashed[2]];
  }
  out.name = squash(text);
  return out;
}

/** The currency a list is in when its prices carry no sign: from the headings, else from the size of the numbers. */
export function listCurrency(tables: Table[]): { currency: Currency; guessed: boolean } {
  for (const t of tables) {
    const printed = currencyIn([...t.header, t.title].join(" "));
    if (printed) return { currency: printed, guessed: false };
  }
  const amounts = tables.flatMap((t) =>
    t.rows.flatMap((r) => r.cells.map(money).filter((m) => m !== null && m.exact) as NonNullable<ReturnType<typeof money>>[])
  );
  if (amounts.some((a) => a.currency)) return { currency: amounts.find((a) => a.currency)!.currency!, guessed: false };
  const last = tables.flatMap((t) => t.rows.flatMap((r) => money(r.cells.findLast(Boolean) ?? "")?.amount ?? []));
  const sorted = (amounts.length ? amounts.map((a) => a.amount) : last).sort((a, b) => a - b);
  // A metre of fabric never costs hundreds of dollars on average: such lists are in lira.
  return { currency: (sorted[Math.floor(sorted.length / 2)] ?? 0) > 120 ? "TRY" : "USD", guessed: true };
}
