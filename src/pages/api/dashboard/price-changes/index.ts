import { query } from "@/server/db";
import { amount, bad, body, idParam, notFound, route } from "@/server/http";

/** Raises or lowers the sale prices of one company, or of all of them. List prices stay as they are. */
export default route({
  POST: {
    role: "admin",
    run: async ({ req, user }) => {
      const { supplierId, percent } = body(req);
      const change = Math.round(amount(percent, { min: -95, max: 500 }) * 100) / 100;
      if (!change) throw bad("number");
      const id = supplierId == null ? null : idParam(supplierId);
      if (id !== null && !(await query("SELECT id FROM suppliers WHERE id = $1", [id])).length) throw notFound();
      await query("INSERT INTO price_changes (supplier_id, percent, created_by) VALUES ($1, $2, $3)", [id, change, user.name]);
    },
  },
});
