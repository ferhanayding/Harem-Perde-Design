import type { Extra } from "../lib/extra.ts";
import type { Kind, Priced } from "../lib/pricing.ts";
import type { Query } from "./db.ts";

export type ProductInput = Priced & {
  page: number | null;
  code: string;
  name: string;
  kind: Kind;
  composition: string;
  features: string;
  /** Columns of the factory's list that have no field of their own. */
  extra: Extra;
  /** Shown to admins only. */
  note: string;
  unsure: boolean;
};

/** Also used by scripts/import-lists.mts, so it only depends on plain modules. */
export async function insertProducts(run: Query, listId: number, products: ProductInput[]) {
  for (let start = 0; start < products.length; start += 200) {
    const part = products.slice(start, start + 200);
    const params: unknown[] = [];
    const tuples = part.map((p, i) => {
      // Page order first, then position on the page; rows typed by hand go last.
      const sort = (p.page ?? 99_999) * 10_000 + start + i;
      const values = [
        listId, sort, p.page, p.code, p.name, p.kind, p.composition, p.features, p.widthCm, p.rollM,
        p.currency, p.unit, p.price, p.rollPrice, p.rollBasis, p.note,
        JSON.stringify(p.extra ?? {}), p.unsure,
      ];
      return `(${values.map((value) => `$${params.push(value)}`).join(",")})`;
    });
    await run(
      `INSERT INTO products (list_id, sort, page, code, name, kind, composition, features, width_cm, roll_m,
         currency, unit, price, roll_price, roll_basis, note, extra, unsure) VALUES ${tuples.join(",")}`,
      params
    );
  }
}
