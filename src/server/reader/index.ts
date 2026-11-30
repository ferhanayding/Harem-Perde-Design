/**
 * Reads price lists (PDF or Excel) without any outside service: finds the table, works out what each
 * column holds, and turns the rows into products. People check the result before it goes on sale.
 */
import { checkReading, unprinted, type Check, type ReadRow } from "./check.ts";
import { kindOf } from "./clean.ts";
import { guessRoles, listCurrency, splitColumns, toProducts, type Role } from "./columns.ts";
import type { Table } from "./grid.ts";
import { pdfTables } from "./pdf.ts";
import { xlsxTables } from "./xlsx.ts";
import type { Currency } from "../../lib/pricing.ts";
import type { ProductInput } from "../products.ts";

export { productFrom, type Check, type Leftover } from "./check.ts";
export { ROLES, type Role } from "./columns.ts";

/** One kind of table in the file, as shown on the column check screen. */
export type ReadTable = {
  /** Same headings and column count: the choices made for one such table apply to all of them. */
  id: string;
  title: string;
  pages: string;
  rows: number;
  columns: { header: string; samples: string[]; role: Role }[];
};

export type Mapping = { roles?: Record<string, Role[]>; currency?: Currency };
/** What the column check screen shows; kept with the list. */
export type Reading = {
  tables: ReadTable[];
  currency: Currency;
  /** The list prints no currency anywhere. */
  currencyGuessed: boolean;
  /** Whether everything in the file was taken. */
  check: Check;
};
export type ReadResult = Reading & {
  products: ProductInput[];
  /** Date printed at the top, yyyy-mm-dd. */
  dated: string | null;
};

export async function readPriceList(data: Buffer, spreadsheet: boolean, mapping: Mapping = {}): Promise<ReadResult> {
  const { tables: raw, source, pages } = spreadsheet ? await xlsxTables(data) : await pdfTables(data);
  const tables = raw.flatMap(splitColumns).filter((t) => t.rows.length);
  const found = listCurrency(tables);
  const currency = mapping.currency ?? found.currency;

  const kind = tables.map((t) => kindOf(t.title)).find(Boolean) ?? "";

  const groups = new Map<string, { tables: Table[]; roles: Role[] }>();
  const products: ProductInput[] = [];
  const rows: ReadRow[] = [];
  for (const table of tables) {
    const id = [...table.header, table.header.length].join("|");
    const group = groups.get(id);
    const saved = mapping.roles?.[id];
    const roles = saved?.length === table.header.length ? saved : (group?.roles ?? guessRoles(table));
    if (group) group.tables.push(table);
    else groups.set(id, { tables: [table], roles });
    toProducts(table, { roles, currency, kind }).forEach((product, i) => {
      const { line, cells } = table.rows[i];
      rows.push({ line, product, leftOut: saved ? cells.filter((_, c) => roles[c] === "ignore") : [] });
      if (!product) return;
      if (mapping.currency) product.currency = mapping.currency;
      if (unprinted(product, [...source[line].parts, ...source.filter((s) => s.row === line).flatMap((s) => s.parts)])) product.unsure = true;
      products.push(product);
    });
  }

  // Some lists repeat their limited-stock products at the end.
  const seen = new Set<string>();
  const unique = products.filter((p) => {
    const id = [p.name, p.code, p.price, p.rollPrice, p.widthCm, p.currency].join("|");
    return !seen.has(id) && seen.add(id);
  });

  const printed = raw.map((t) => /(\d{2})[./](\d{2})[./](20\d{2})/.exec(`${t.title} ${t.rows[0]?.section ?? ""}`)).find(Boolean);
  return {
    products: unique,
    currency,
    currencyGuessed: found.guessed && !mapping.currency,
    check: checkReading(source, pages, rows, spreadsheet),
    dated: printed ? `${printed[3]}-${printed[2]}-${printed[1]}` : null,
    tables: [...groups].map(([id, { tables: list, roles }]) => {
      const pages = [...new Set(list.flatMap((t) => t.rows.map((r) => r.page)))].sort((a, b) => a - b);
      return {
        id,
        title: list[0].title.slice(0, 120),
        pages: pages.length > 1 ? `${pages[0]}–${pages.at(-1)}` : String(pages[0] ?? 1),
        rows: list.reduce((sum, t) => sum + t.rows.length, 0),
        columns: roles.map((role, i) => ({
          header: list[0].header[i] ?? "",
          samples: [...new Set(list.flatMap((t) => t.rows.map((r) => r.cells[i] ?? "")).filter(Boolean))].slice(0, 3),
          role,
        })),
      };
    }),
  };
}
