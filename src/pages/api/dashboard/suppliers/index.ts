import { supplierNameTaken } from "@/server/catalog";
import { query } from "@/server/db";
import { bad, body, route, text } from "@/server/http";

export default route({
  POST: {
    role: "admin",
    run: async ({ req }) => {
      const name = text(body(req).name, 80);
      if (await supplierNameTaken(name)) throw bad("supplierExists");
      const [supplier] = await query<{ id: number }>("INSERT INTO suppliers (name) VALUES ($1) RETURNING id", [name]);
      return supplier;
    },
  },
});
