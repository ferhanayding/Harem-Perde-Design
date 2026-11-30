import { withoutPrices, type Extra } from "@/lib/extra";
import { baseCost, changeFactor, fold, salePrice, type Kind, type Priced, type SaleUnit } from "@/lib/pricing";
import type { Role } from "./auth.ts";
import { query, tx, type Query } from "./db.ts";
import { bad, notFound } from "./http.ts";
import { insertProducts, type ProductInput } from "./products.ts";
import type { Reading } from "./reader/index.ts";
import { loadPricing, type Pricing } from "./settings.ts";

export { insertProducts, type ProductInput };
export type Product = ProductInput & { id: number };

type Place = { supplierId: number; listId: number };
type Details = {
  id: number;
  code: string;
  name: string;
  kind: Kind;
  composition: string;
  features: string;
  extra: Extra;
  widthCm: number | null;
};

/** What staff receive. Costs, rates and the multiplier never leave the server for them. */
export type StaffRow = Place & Details & { sale: number | null; unit: SaleUnit };
export type AdminRow = Place & Details & Priced & { page: number | null; note: string };

export type CatalogList = {
  id: number;
  supplierId: number;
  title: string;
  /** Date printed on the list, yyyy-mm-dd. */
  dated: string | null;
  /** Admins only. */
  fileId: string | null;
};
export type Catalog = {
  suppliers: { id: number; name: string }[];
  lists: CatalogList[];
} & ({ role: "admin"; rows: AdminRow[]; pricing: Pricing } | { role: "worker"; rows: StaffRow[] });

const PRICED = `p.currency, p.unit, p.price, p.roll_price AS "rollPrice", p.roll_basis AS "rollBasis",
  p.roll_m AS "rollM", p.width_cm AS "widthCm"`;
const DETAILS = "p.id, p.code, p.name, p.kind, p.composition, p.features, p.extra";

export async function loadCatalog(role: Role): Promise<Catalog> {
  const [rows, lists, suppliers, pricing] = await Promise.all([
    query<AdminRow>(
      `SELECT ${DETAILS}, ${PRICED}, p.page, p.note, l.supplier_id AS "supplierId", l.id AS "listId"
       FROM products p JOIN price_lists l ON l.id = p.list_id JOIN suppliers s ON s.id = l.supplier_id
       WHERE l.status = 'active' ORDER BY s.name, l.sort, l.id, p.sort, p.id`
    ),
    query<CatalogList>(
      `SELECT l.id, l.supplier_id AS "supplierId", l.title, l.dated, l.file_id AS "fileId"
       FROM price_lists l WHERE l.status = 'active' ORDER BY l.sort, l.id`
    ),
    query<{ id: number; name: string }>(
      `SELECT id, name FROM suppliers s WHERE EXISTS
         (SELECT 1 FROM price_lists l WHERE l.supplier_id = s.id AND l.status = 'active') ORDER BY name`
    ),
    loadPricing(),
  ]);
  if (role === "admin") return { role, rows, lists, suppliers, pricing };
  return {
    role,
    suppliers,
    lists: lists.map((list) => ({ ...list, fileId: null })),
    rows: rows.map((row) => {
      const base = baseCost(row, pricing.basis);
      return {
        id: row.id,
        supplierId: row.supplierId,
        listId: row.listId,
        code: row.code,
        name: row.name,
        kind: row.kind,
        composition: row.composition,
        features: row.features,
        extra: withoutPrices(row.extra),
        widthCm: row.widthCm,
        sale:
          base &&
          salePrice(base.amount, pricing.rates[row.currency], pricing.multiplier * changeFactor(pricing.changes, row.supplierId)),
        unit: base?.unit ?? "m",
      };
    }),
  };
}

export type ListStatus = "draft" | "active" | "archived";
export type ListSummary = {
  id: number;
  supplierId: number;
  supplier: string;
  title: string;
  status: ListStatus;
  fileId: string | null;
  fileName: string | null;
  pages: number | null;
  products: number;
  dated: string | null;
  /** ISO date, already cut to the day. */
  createdAt: string;
};

const LIST = `l.id, l.supplier_id AS "supplierId", s.name AS supplier, l.title, l.status, l.dated,
  l.file_id AS "fileId", f.name AS "fileName", f.pages,
  (SELECT count(*)::int FROM products p WHERE p.list_id = l.id) AS products,
  to_char(l.created_at AT TIME ZONE 'Asia/Baku', 'YYYY-MM-DD') AS "createdAt"`;
const LIST_FROM = "FROM price_lists l JOIN suppliers s ON s.id = l.supplier_id LEFT JOIN files f ON f.id = l.file_id";

export const loadLists = () =>
  query<ListSummary>(
    `SELECT ${LIST} ${LIST_FROM}
     ORDER BY s.name, CASE l.status WHEN 'draft' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, l.sort, l.created_at DESC`
  );

export async function loadList(id: number): Promise<ListSummary> {
  const [list] = await query<ListSummary>(`SELECT ${LIST} ${LIST_FROM} WHERE l.id = $1`, [id]);
  if (!list) throw notFound();
  return list;
}

/** How the list's file was read; null when it never was. */
export async function loadReading(id: number): Promise<Reading | null> {
  const [row] = await query<{ reading: Reading | null }>("SELECT reading FROM price_lists WHERE id = $1", [id]);
  return row?.reading ?? null;
}

export type Change = {
  id: number;
  supplierId: number | null;
  supplier: string | null;
  percent: number;
  by: string;
  /** dd.mm.yyyy */
  date: string;
};
export const loadChanges = () =>
  query<Change>(
    `SELECT c.id, c.supplier_id AS "supplierId", s.name AS supplier, c.percent, c.created_by AS by,
       to_char(c.created_at AT TIME ZONE 'Asia/Baku', 'DD.MM.YYYY') AS date
     FROM price_changes c LEFT JOIN suppliers s ON s.id = c.supplier_id ORDER BY c.id DESC`
  );

export type Supplier = { id: number; name: string; lists: number };
export const loadSuppliers = () =>
  query<Supplier>(
    `SELECT s.id, s.name, (SELECT count(*)::int FROM price_lists l WHERE l.supplier_id = s.id) AS lists
     FROM suppliers s ORDER BY s.name`
  );

/** Compared in code because database lower-casing of Ö, Ə or İ depends on the server's locale. */
export async function supplierNameTaken(name: string, exceptId = 0): Promise<boolean> {
  const rows = await query<{ id: number; name: string }>("SELECT id, name FROM suppliers");
  return rows.some((s) => s.id !== exceptId && fold(s.name) === fold(name));
}

export async function loadProducts(listId: number): Promise<Product[]> {
  return query<Product>(
    `SELECT ${DETAILS}, ${PRICED}, p.page, p.note, p.unsure FROM products p WHERE p.list_id = $1 ORDER BY p.sort, p.id`,
    [listId]
  );
}

/** Two rows are "the same product" across years when code, name and width agree. */
export const productKey = (p: Pick<Product, "code" | "name" | "widthCm">) =>
  [fold(p.code), fold(p.name), p.widthCm ?? ""].join("|").replace(/\s+/g, " ");

const COLUMNS: Record<keyof ProductInput, string> = {
  page: "page",
  code: "code",
  name: "name",
  kind: "kind",
  composition: "composition",
  features: "features",
  widthCm: "width_cm",
  rollM: "roll_m",
  currency: "currency",
  unit: "unit",
  price: "price",
  rollPrice: "roll_price",
  rollBasis: "roll_basis",
  note: "note",
  extra: "extra",
  unsure: "unsure",
};

export async function updateProduct(id: number, patch: Partial<ProductInput>) {
  const keys = Object.keys(patch) as (keyof ProductInput)[];
  if (!keys.length) throw bad();
  const sets = keys.map((k, i) => `${COLUMNS[k]} = $${i + 2}`);
  const rows = await query(`UPDATE products SET ${sets.join(", ")} WHERE id = $1 RETURNING id`, [
    id,
    ...keys.map((k) => (k === "extra" ? JSON.stringify(patch.extra) : patch[k])),
  ]);
  if (!rows.length) throw notFound();
}

/** Puts a list on sale. `replaces` moves last year's list to the archive in the same step. */
export async function publishList(id: number, replaces: number | null) {
  await tx(async (run) => {
    const [list] = await run<{ supplier_id: number; status: ListStatus }>(
      "SELECT supplier_id, status FROM price_lists WHERE id = $1 FOR UPDATE",
      [id]
    );
    if (!list) throw notFound();
    const [{ n }] = await run<{ n: number }>("SELECT count(*)::int AS n FROM products WHERE list_id = $1", [id]);
    if (!n) throw bad("emptyList");
    if (replaces !== null) {
      const archived = await run(
        `UPDATE price_lists SET status = 'archived'
         WHERE id = $1 AND id <> $2 AND supplier_id = $3 AND status = 'active' RETURNING id`,
        [replaces, id, list.supplier_id]
      );
      if (!archived.length) throw bad();
    }
    await run("UPDATE price_lists SET status = 'active' WHERE id = $1", [id]);
  });
}

export async function archiveList(id: number) {
  const rows = await query("UPDATE price_lists SET status = 'archived' WHERE id = $1 AND status = 'active' RETURNING id", [
    id,
  ]);
  if (!rows.length) throw notFound();
}

export async function deleteList(id: number) {
  await tx(async (run: Query) => {
    const [list] = await run<{ file_id: string | null }>("DELETE FROM price_lists WHERE id = $1 RETURNING file_id", [id]);
    if (!list) throw notFound();
    if (list.file_id) await run("DELETE FROM files WHERE id = $1", [list.file_id]);
  });
}

/** Takes the company's lists, products and files with it. */
export async function deleteSupplier(id: number) {
  await tx(async (run: Query) => {
    const lists = await run<{ file_id: string | null }>(
      "DELETE FROM price_lists WHERE supplier_id = $1 RETURNING file_id",
      [id]
    );
    const files = lists.flatMap((l) => l.file_id ?? []);
    if (files.length) await run("DELETE FROM files WHERE id = ANY($1)", [files]);
    const rows = await run("DELETE FROM suppliers WHERE id = $1 RETURNING id", [id]);
    if (!rows.length) throw notFound();
  });
}
