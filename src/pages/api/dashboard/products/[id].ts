import { updateProduct, type ProductInput } from "@/server/catalog";
import { query } from "@/server/db";
import { CURRENCIES, KINDS } from "@/lib/pricing";
import { amountOrNull, bad, body, idParam, notFound, oneOf, route, text } from "@/server/http";
import type { Extra } from "@/lib/extra";

function readExtra(value: unknown): Extra {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw bad();
  const pairs = Object.entries(value);
  if (pairs.length > 20) throw bad();
  return Object.fromEntries(pairs.map(([label, v]) => [text(label, 40), text(v, 200)]));
}

const readers: { [K in keyof ProductInput]?: (value: unknown) => ProductInput[K] } = {
  code: (v) => text(v, 120, false),
  name: (v) => text(v, 300, false),
  features: (v) => text(v, 1000, false),
  kind: (v) => oneOf(v, ["", ...KINDS]),
  composition: (v) => text(v, 300, false),
  note: (v) => text(v, 300, false),
  extra: readExtra,
  widthCm: amountOrNull,
  rollM: amountOrNull,
  currency: (v) => oneOf(v, CURRENCIES),
  price: amountOrNull,
  rollPrice: amountOrNull,
  unit: (v) => oneOf(v, ["m", "m2", "pcs"]),
  rollBasis: (v) => oneOf(v, ["m", "roll"]),
};

export default route({
  PATCH: {
    role: "admin",
    run: async ({ req }) => {
      const input = body(req);
      const patch: Record<string, unknown> = {};
      for (const [key, read] of Object.entries(readers)) if (key in input) patch[key] = read(input[key]);
      // A row someone has touched counts as checked.
      await updateProduct(idParam(req.query.id), { ...(patch as Partial<ProductInput>), unsure: false });
    },
  },
  DELETE: {
    role: "admin",
    run: async ({ req }) => {
      const rows = await query("DELETE FROM products WHERE id = $1 RETURNING id", [idParam(req.query.id)]);
      if (!rows.length) throw notFound();
    },
  },
});
