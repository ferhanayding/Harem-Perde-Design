import { deleteList } from "@/server/catalog";
import { query } from "@/server/db";
import { body, idParam, notFound, route, text } from "@/server/http";

export default route({
  PATCH: {
    role: "admin",
    run: async ({ req }) => {
      const id = idParam(req.query.id);
      const title = text(body(req).title, 120);
      const rows = await query("UPDATE price_lists SET title = $2 WHERE id = $1 RETURNING id", [id, title]);
      if (!rows.length) throw notFound();
    },
  },
  DELETE: { role: "admin", run: async ({ req }) => deleteList(idParam(req.query.id)) },
});
