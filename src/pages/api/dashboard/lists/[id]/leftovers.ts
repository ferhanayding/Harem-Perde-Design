import { insertProducts } from "@/server/catalog";
import { tx } from "@/server/db";
import { bad, body, idParam, notFound, route } from "@/server/http";
import { productFrom, type Reading } from "@/server/reader";

/** Decides about lines of the file that were not taken: `add` makes the line a product, otherwise it is put aside. */
export default route({
  POST: {
    role: "admin",
    run: async ({ req }) => {
      const id = idParam(req.query.id);
      const { index, add } = body(req);
      if (!Number.isInteger(index) || typeof add !== "boolean") throw bad();
      await tx(async (run) => {
        const [list] = await run<{ status: string; reading: Reading | null }>(
          "SELECT status, reading FROM price_lists WHERE id = $1 FOR UPDATE",
          [id]
        );
        if (!list) throw notFound();
        const line = list.reading?.check?.leftovers[index as number];
        if (list.status !== "draft" || !list.reading || !line || line.done) throw bad();
        if (add) await insertProducts(run, id, [productFrom(line, list.reading.currency)]);
        line.done = true;
        await run("UPDATE price_lists SET reading = $2::jsonb WHERE id = $1", [id, JSON.stringify(list.reading)]);
      });
    },
  },
});
