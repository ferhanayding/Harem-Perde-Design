import { query } from "@/server/db";
import { idParam, notFound, route } from "@/server/http";

export default route({
  DELETE: {
    role: "admin",
    run: async ({ req }) => {
      const rows = await query("DELETE FROM price_changes WHERE id = $1 RETURNING id", [idParam(req.query.id)]);
      if (!rows.length) throw notFound();
    },
  },
});
