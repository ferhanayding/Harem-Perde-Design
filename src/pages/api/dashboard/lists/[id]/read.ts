import { insertProducts, loadList } from "@/server/catalog";
import { tx } from "@/server/db";
import { isSpreadsheet, readFile } from "@/server/files";
import { bad, body, idParam, oneOf, route } from "@/server/http";
import { readPriceList, ROLES, type Mapping, type Role } from "@/server/reader";
import { CURRENCIES } from "@/lib/pricing";

export const config = { maxDuration: 60 };

function readMapping(input: Record<string, unknown>): Mapping {
  const mapping: Mapping = {};
  if (input.currency) mapping.currency = oneOf(input.currency, CURRENCIES);
  if (input.roles) {
    if (typeof input.roles !== "object" || Array.isArray(input.roles)) throw bad();
    const entries = Object.entries(input.roles);
    if (entries.length > 50) throw bad();
    mapping.roles = Object.fromEntries(
      entries.map(([id, roles]): [string, Role[]] => {
        if (!Array.isArray(roles) || roles.length > 60 || id.length > 2000) throw bad();
        return [id, roles.map((r) => oneOf(r, ROLES))];
      })
    );
  }
  return mapping;
}

/** Reads the draft's file into rows. Rows typed by hand stay; rows that came from the file are replaced. */
export default route({
  POST: {
    role: "admin",
    run: async ({ req }) => {
      const list = await loadList(idParam(req.query.id));
      if (list.status !== "draft" || !list.fileId) throw bad();
      const mapping = readMapping(body(req));
      let result;
      try {
        result = await readPriceList(await readFile(list.fileId), isSpreadsheet(list.fileName ?? ""), mapping);
      } catch (error) {
        console.error("[dashboard] price list could not be read", error);
        throw bad("unreadable");
      }
      const { products, dated, ...reading } = result;
      if (!products.length) throw bad("unreadable");

      await tx(async (run) => {
        const [current] = await run<{ status: string }>("SELECT status FROM price_lists WHERE id = $1 FOR UPDATE", [list.id]);
        if (current?.status !== "draft") throw bad();
        await run("DELETE FROM products WHERE list_id = $1 AND page IS NOT NULL", [list.id]);
        await insertProducts(run, list.id, products);
        await run("UPDATE price_lists SET reading = $2::jsonb, dated = COALESCE(dated, $3) WHERE id = $1", [
          list.id,
          JSON.stringify(reading),
          dated,
        ]);
      });
      return { rows: products.length };
    },
  },
});
