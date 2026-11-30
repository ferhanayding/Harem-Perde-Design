import Link from "next/link";
import { useState } from "react";
import { CURRENCIES, formatPlain, SIGN } from "@/lib/pricing";
import type { Pricing } from "@/server/settings";
import { api, errorCode } from "./api";
import { useDash, type ErrorCode } from "./i18n";
import { Button, ErrorText, NumberInput } from "./ui";

type Props = {
  saved: Pricing;
  /** What is typed in the multiplier box; the table follows it before it is saved. */
  multiplier: number | null;
  onMultiplier: (value: number | null) => void;
  onSaved: (pricing: Pricing) => void;
};

/** "How many times?" on top of the prices. Rates are only shown here; they are changed under settings. */
export default function PricingBar({ saved, multiplier, onMultiplier, onSaved }: Props) {
  const { t } = useDash();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const changed = multiplier !== null && multiplier !== saved.multiplier;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await api<Pricing>("PATCH", "settings", { multiplier }));
    } catch (e) {
      setError(errorCode(e));
    }
    setBusy(false);
  };

  return (
    <section className="border border-sand bg-linen px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="multiplier" className="text-lg font-medium">
            {t.prices.multiplier}
          </label>
          <NumberInput
            id="multiplier"
            value={multiplier}
            onValue={onMultiplier}
            onKeyDown={(e) => e.key === "Enter" && changed && multiplier > 0 && save()}
            className="!w-24 text-center text-xl font-medium"
          />
          {changed && (
            <>
              <Button disabled={busy || multiplier <= 0} onClick={save}>
                {t.prices.save}
              </Button>
              <Button tone="line" onClick={() => onMultiplier(saved.multiplier)}>
                {t.prices.cancel}
              </Button>
              <span className="text-base text-accent">{t.prices.preview}</span>
            </>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-x-6 text-base tabular-nums">
          {CURRENCIES.map((c) => (
            <span key={c} className="whitespace-nowrap">
              1 {SIGN[c]} = <b className="font-medium">{formatPlain(saved.rates[c])} ₼</b>
            </span>
          ))}
          <Link href="/dashboard/settings" className="inline-flex h-12 items-center underline underline-offset-4">
            {t.prices.edit}
          </Link>
        </p>
      </div>
      <ErrorText code={error} />
    </section>
  );
}
