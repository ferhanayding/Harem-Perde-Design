import { amount, bad, body, oneOf, route } from "@/server/http";
import { loadPricing, saveRates, saveSetting } from "@/server/settings";
import { CURRENCIES, type Basis, type Currency } from "@/lib/pricing";

export default route({
  PATCH: {
    role: "admin",
    run: async ({ req }) => {
      const input = body(req);
      if (input.multiplier !== undefined)
        await saveSetting("multiplier", amount(input.multiplier, { min: 0.01, max: 100 }));
      if (input.basis !== undefined) await saveSetting("basis", oneOf<Basis>(input.basis, ["cut", "roll"]));
      if (input.rates !== undefined) {
        if (!input.rates || typeof input.rates !== "object") throw bad();
        const changes: Partial<Record<Currency, number | null>> = {};
        for (const [key, value] of Object.entries(input.rates))
          changes[oneOf(key, CURRENCIES)] = value === null ? null : amount(value, { min: 0.0001, max: 10_000 });
        await saveRates(changes);
      }
      return loadPricing();
    },
  },
});
