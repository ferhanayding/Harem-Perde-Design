import { insertProducts, loadList } from "@/server/catalog";
import { tx } from "@/server/db";
import { idParam, route } from "@/server/http";

/** Adds an empty row to fill in by hand. */
export default route({
  POST: {
    role: "admin",
    run: async ({ req }) => {
      const list = await loadList(idParam(req.query.id));
      const text = { page: null, code: "", name: "", kind: "", composition: "", features: "", note: "" } as const;
      const prices = { currency: "USD", unit: "m", price: null, rollPrice: null, rollBasis: "m" } as const;
      await tx((run) =>
        insertProducts(run, list.id, [{ ...text, ...prices, widthCm: null, rollM: null, extra: {}, unsure: false }])
      );
    },
  },
});
