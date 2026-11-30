import { useEffect, useRef } from "react";
import { formatNumber, round2, type SaleUnit } from "@/lib/pricing";
import { useDash } from "./i18n";
import { Button, Input, NumberInput } from "./ui";

export type CalcLine = {
  key: number;
  productId: number | null;
  label: string;
  unit: SaleUnit;
  amount: number | null;
  /** Typed price; null means "use the table's current sale price". */
  price: number | null;
};

export type CalcView = CalcLine & { current: number | null; cost: number | null };

type Props = {
  lines: CalcView[];
  open: boolean;
  onOpen: (open: boolean) => void;
  onChange: (key: number, patch: Partial<CalcLine>) => void;
  onRemove: (key: number) => void;
  onAddCustom: () => void;
  onClear: () => void;
  showCost: boolean;
};

export const linePrice = (line: CalcView) => line.price ?? line.current;
export const lineTotal = (line: CalcView) => {
  const price = linePrice(line);
  return price !== null && line.amount !== null ? round2(price * line.amount) : null;
};

export const calcTotal = (lines: CalcView[]) => round2(lines.reduce((sum, line) => sum + (lineTotal(line) ?? 0), 0));

/** Width of the panel on wide screens; the page makes the same room for it. */
export const CALC_WIDTH = "26rem";

export default function Calculator({ lines, open, onOpen, onChange, onRemove, onAddCustom, onClear, showCost }: Props) {
  const { t } = useDash();
  const panel = useRef<HTMLElement>(null);
  const total = calcTotal(lines);
  const cost = round2(lines.reduce((sum, line) => sum + (line.cost !== null ? line.cost * (line.amount ?? 0) : 0), 0));

  // A product added from the table is ready for its amount to be typed.
  const count = lines.length;
  const previous = useRef(count);
  useEffect(() => {
    if (open && count > previous.current)
      panel.current?.querySelector<HTMLInputElement>("li:last-child [data-amount]")?.focus();
    previous.current = count;
  }, [open, count]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpen]);

  return (
    <aside
      ref={panel}
      aria-label={t.calc.title}
      inert={!open}
      style={{ "--calc": CALC_WIDTH } as React.CSSProperties}
      className={`fixed inset-x-0 bottom-0 z-40 flex max-h-[88svh] flex-col border-t-2 border-ink bg-paper transition-transform duration-300 ease-soft sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[var(--calc)] sm:border-l-2 sm:border-t-0 ${
        open
          ? "translate-y-0 shadow-[0_-8px_40px_rgba(30,26,23,0.16)] sm:translate-x-0"
          : "translate-y-full sm:translate-x-full sm:translate-y-0"
      }`}
    >
      <div className="flex min-h-20 shrink-0 items-center justify-between gap-3 border-b border-sand px-5">
        <h2 className="font-serif text-3xl">{t.calc.title}</h2>
        <Button tone="line" onClick={() => onOpen(false)}>
          {t.calc.close}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-5">
        {!count && <p className="py-6 text-lg">{t.calc.empty}</p>}
        <ul className="divide-y-2 divide-sand">
          {lines.map((line) => {
            const result = lineTotal(line);
            return (
              <li key={line.key} className="py-5">
                <div className="flex items-start justify-between gap-3">
                  {line.productId === null ? (
                    <Input
                      value={line.label}
                      placeholder={t.calc.customName}
                      aria-label={t.calc.customName}
                      onChange={(e) => onChange(line.key, { label: e.target.value })}
                    />
                  ) : (
                    <p className="pt-2 text-lg font-medium leading-snug">{line.label}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemove(line.key)}
                    aria-label={`${t.calc.remove}: ${line.label}`}
                    className="h-12 shrink-0 px-2 text-base text-accent underline underline-offset-4"
                  >
                    {t.calc.remove}
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label>
                    <span className="mb-1 block text-base font-medium">{t.calc.howMany[line.unit]}</span>
                    <NumberInput
                      data-amount
                      value={line.amount}
                      onValue={(amount) => onChange(line.key, { amount })}
                      placeholder="0"
                      className="!h-14 text-xl font-medium"
                    />
                  </label>
                  <label>
                    <span className="mb-1 block text-base font-medium">{t.calc.price[line.unit]}</span>
                    <NumberInput
                      value={linePrice(line)}
                      onValue={(price) => onChange(line.key, { price })}
                      placeholder="0"
                      className="!h-14 text-xl"
                    />
                  </label>
                </div>
                <p className="mt-3 flex items-baseline justify-between text-lg">
                  <span>{t.calc.result}</span>
                  <output className="text-2xl font-medium tabular-nums">{result === null ? "—" : `${formatNumber(result)} ₼`}</output>
                </p>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-3 py-4">
          <Button tone="line" onClick={onAddCustom}>
            + {t.calc.custom}
          </Button>
          {count > 0 && (
            <Button tone="line" onClick={onClear}>
              {t.calc.clear}
            </Button>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t-2 border-ink bg-linen px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-xl font-medium">{t.calc.total}</span>
          <output className="text-4xl font-medium leading-tight tabular-nums">{formatNumber(total)} ₼</output>
        </p>
        {showCost && cost > 0 && (
          <p className="mt-1 flex items-baseline justify-between text-base text-muted">
            <span>{t.calc.cost}</span>
            <span className="tabular-nums">{formatNumber(cost)} ₼</span>
          </p>
        )}
      </div>
    </aside>
  );
}
