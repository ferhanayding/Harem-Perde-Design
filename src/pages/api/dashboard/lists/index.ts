import { query, tx } from "@/server/db";
import { createFile } from "@/server/files";
import { bad, body, idParam, notFound, route, text } from "@/server/http";

/** Starts a draft list. The file itself follows in pieces through /files/[id]. */
export default route({
  POST: {
    role: "admin",
    run: async ({ req }) => {
      const input = body(req);
      const supplierId = idParam(input.supplierId);
      const title = text(input.title, 120);
      const [supplier] = await query("SELECT id FROM suppliers WHERE id = $1", [supplierId]);
      if (!supplier) throw notFound();
      const dated = input.dated ? text(input.dated, 10) : null;
      if (dated && !/^\d{4}-\d\d-\d\d$/.test(dated)) throw bad();
      const file = input.file as { name?: unknown; size?: unknown } | null | undefined;
      return tx(async (run) => {
        const fileId = file ? await createFile(run, text(file.name, 200), Number(file.size)) : null;
        const [list] = await run<{ id: number }>(
          "INSERT INTO price_lists (supplier_id, title, file_id, dated) VALUES ($1, $2, $3, $4) RETURNING id",
          [supplierId, title, fileId, dated]
        );
        return { id: list.id, fileId };
      });
    },
  },
});
