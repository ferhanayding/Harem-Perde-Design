import { deleteSupplier, supplierNameTaken } from "@/server/catalog";
import { query } from "@/server/db";
import { bad, body, idParam, notFound, route, text } from "@/server/http";

export default route({
  PATCH: {
    role: "admin",
    run: async ({ req }) => {
      const id = idParam(req.query.id);
      const name = text(body(req).name, 80);
      if (await supplierNameTaken(name, id)) throw bad("supplierExists");
      const rows = await query("UPDATE suppliers SET name = $2 WHERE id = $1 RETURNING id", [id, name]);
      if (!rows.length) throw notFound();
    },
  },
  DELETE: {
    role: "admin",
    run: async ({ req }) => {
      await deleteSupplier(idParam(req.query.id));
    },
  },
});
