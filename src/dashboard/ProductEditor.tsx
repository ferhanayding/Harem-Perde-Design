import { Fragment, useEffect, useState, type ReactNode } from "react";
import { formatExtra, parseExtra } from "@/lib/extra";
import { baseCost, CURRENCIES, formatNumber, formatPlain, KINDS, parseNumber, SIGN } from "@/lib/pricing";
import type { Product } from "@/server/catalog";
import { useDash, type DashDict } from "./i18n";
import { Button, ConfirmButton, Field, fieldClass } from "./ui";

export type Problem = keyof Pick<DashDict["list"], "unsure" | "noPrice" | "noRoll" | "noWidth">;

/** What someone should look at before this row goes on sale. */
export function problems(p: Product): Problem[] {
  const base = baseCost(p, "cut");
  const found: Problem[] = [];
  if (p.unsure) found.push("unsure");
  if (!base) found.push("noPrice");
  else if (base.unit === "roll") found.push("noRoll");
  else if (base.unit === "m2") found.push("noWidth");
  return found;
}

type Props = {
  products: Product[];
  previousOf: ((p: Product) => { amount: number; unit: string } | null) | null;
  onPatch: (id: number, change: Partial<Product>) => void;
  onRemove: (id: number) => void;
};

/** The columns people check stand in the table; the rest opens under the row. */
const COLUMNS = 8;

export default function ProductEditor({ products, previousOf, onPatch, onRemove }: Props) {
  const { t } = useDash();
  const [open, setOpen] = useState<number | null>(null);
  const th = "h-14 px-2 font-medium";
  return (
    <div className="relative overflow-x-auto border border-sand bg-white">
      <table className="w-full min-w-[64rem] border-collapse text-left text-base">
        <thead className="border-b-2 border-ink/70">
          <tr>
            <th scope="col" className={`${th} min-w-[14rem] pl-5`}>{t.list.name}</th>
            <th scope="col" className={`${th} w-[9rem]`}>{t.list.code}</th>
            <th scope="col" className={`${th} w-[7rem] text-right`}>{t.list.width}</th>
            <th scope="col" className={`${th} w-[8rem] text-right`}>{t.list.price}</th>
            <th scope="col" className={`${th} w-[8rem] text-right`}>{t.list.rollPrice}</th>
            <th scope="col" className={`${th} w-[6rem]`}>{t.list.currency}</th>
            <th scope="col" className={`${th} w-[9rem] text-right`}>{t.list.metre}</th>
            <th scope="col" className={`${th} w-[8rem]`}>
              <span className="sr-only">{t.list.details}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sand">
          {products.map((product) => (
            <Fragment key={product.id}>
              <EditorRow
                product={product}
                previous={previousOf ? previousOf(product) : undefined}
                open={open === product.id}
                onOpen={() => setOpen(open === product.id ? null : product.id)}
                onPatch={(change) => onPatch(product.id, change)}
              />
              {open === product.id && (
                <tr className="bg-linen">
                  <td colSpan={COLUMNS} className="p-5">
                    <Details
                      product={product}
                      onPatch={(change) => onPatch(product.id, change)}
                      onRemove={() => onRemove(product.id)}
                    />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type RowProps = {
  product: Product;
  /** undefined: nothing to compare with. null: not in the old list. */
  previous: { amount: number; unit: string } | null | undefined;
  open: boolean;
  onOpen: () => void;
  onPatch: (change: Partial<Product>) => void;
};

function EditorRow({ product, previous, open, onOpen, onPatch }: RowProps) {
  const { t } = useDash();
  const base = baseCost(product, "cut");
  const found = problems(product);
  const change =
    previous && base && previous.unit === `${base.unit} ${product.currency}` && previous.amount > 0
      ? (base.amount / previous.amount - 1) * 100
      : null;

  return (
    <tr className={found.length ? "bg-accent/5" : "even:bg-paper"}>
      <td className="py-2 pl-3 pr-2">
        <TextCell label={t.list.name} value={product.name} onSave={(name) => onPatch({ name })} />
        {found.length > 0 && (
          <p className="px-3 pt-1 text-base text-accent">{found.map((problem) => t.list[problem]).join(" · ")}</p>
        )}
      </td>
      <td className="p-2">
        <TextCell label={t.list.code} value={product.code} onSave={(code) => onPatch({ code })} />
      </td>
      <td className="p-2">
        <NumberCell label={t.list.width} value={product.widthCm} onSave={(widthCm) => onPatch({ widthCm })} />
      </td>
      <td className="p-2">
        <NumberCell label={t.list.price} value={product.price} onSave={(price) => onPatch({ price })} />
      </td>
      <td className="p-2">
        <NumberCell label={t.list.rollPrice} value={product.rollPrice} onSave={(rollPrice) => onPatch({ rollPrice })} />
      </td>
      <td className="p-2">
        <Choice
          label={t.list.currency}
          value={product.currency}
          options={CURRENCIES.map((c) => [c, SIGN[c]])}
          onSave={(currency) => onPatch({ currency })}
        />
      </td>
      <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">
        {base ? (
          <>
            <span className="text-lg font-medium">
              {formatNumber(base.amount)} {SIGN[product.currency]}
            </span>
            {base.unit !== "m" && <span className="text-muted"> {t.perUnit[base.unit]}</span>}
          </>
        ) : (
          "—"
        )}
        {previous === null && <span className="block text-muted">{t.list.isNew}</span>}
        {previous && (
          <span className="block text-muted">
            {t.list.previous} {formatNumber(previous.amount)}
            {change !== null && Math.abs(change) >= 0.05 && (
              <b className={`font-medium ${change > 0 ? "text-accent" : "text-ink"}`}>
                {" "}
                {change > 0 ? "+" : "−"}
                {t.percent(formatPlain(Math.abs(change), 1))}
              </b>
            )}
          </span>
        )}
      </td>
      <td className="p-2 pr-3 text-right">
        <Button tone={open ? "solid" : "line"} aria-expanded={open} className="!px-4" onClick={onOpen}>
          {open ? t.calc.close : t.list.details}
        </Button>
      </td>
    </tr>
  );
}

function Details({ product, onPatch, onRemove }: { product: Product; onPatch: RowProps["onPatch"]; onRemove: () => void }) {
  const { t } = useDash();
  return (
    <div className="grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label={t.list.kind}>
        <Choice
          label={t.list.kind}
          value={product.kind}
          options={[["", "—"], ...KINDS.map((k): [typeof k, ReactNode] => [k, t.kinds[k]])]}
          onSave={(kind) => onPatch({ kind })}
        />
      </Field>
      <Field label={t.list.composition}>
        <TextCell label={t.list.composition} value={product.composition} onSave={(composition) => onPatch({ composition })} />
      </Field>
      <Field label={t.list.features}>
        <TextCell label={t.list.features} value={product.features} onSave={(features) => onPatch({ features })} />
      </Field>
      <Field label={t.list.unit}>
        <Choice
          label={t.list.unit}
          value={product.unit}
          options={[
            ["m", `1 ${t.units.m}`],
            ["m2", `1 ${t.units.m2}`],
            ["pcs", `1 ${t.units.pcs}`],
          ]}
          onSave={(unit) => onPatch({ unit })}
        />
      </Field>
      <Field label={t.list.basis}>
        <Choice
          label={t.list.basis}
          value={product.rollBasis}
          disabled={product.rollPrice === null}
          options={[
            ["m", t.list.basisM],
            ["roll", t.list.basisRoll],
          ]}
          onSave={(rollBasis) => onPatch({ rollBasis })}
        />
      </Field>
      <Field label={t.list.roll}>
        <NumberCell label={t.list.roll} value={product.rollM} onSave={(rollM) => onPatch({ rollM })} />
      </Field>
      <Field label={t.list.extra} hint={t.list.extraHint}>
        <TextCell label={t.list.extra} value={formatExtra(product.extra)} onSave={(line) => onPatch({ extra: parseExtra(line) })} />
      </Field>
      <Field label={t.list.note}>
        <TextCell label={t.list.note} value={product.note} onSave={(note) => onPatch({ note })} />
      </Field>
      <div className="flex items-start sm:pt-8">
        <ConfirmButton label={t.lists.remove} onConfirm={onRemove} />
      </div>
    </div>
  );
}

type ChoiceProps<T extends string> = {
  label: string;
  value: T;
  options: [T, ReactNode][];
  onSave: (value: T) => void;
  disabled?: boolean;
};

const Choice = <T extends string>({ label, value, options, onSave, disabled }: ChoiceProps<T>) => (
  <select
    aria-label={label}
    value={value}
    disabled={disabled}
    onChange={(e) => onSave(e.target.value as T)}
    className={`${fieldClass} !border-muted/30 disabled:opacity-45`}
  >
    {options.map(([key, text]) => (
      <option key={key} value={key}>
        {text}
      </option>
    ))}
  </select>
);

type CellProps = {
  label: string;
  saved: string;
  onCommit: (text: string, reset: () => void) => void;
  numeric?: boolean;
};

/** Saves when the field is left or Enter is pressed; Escape restores the old value. */
function Cell({ label, saved, onCommit, numeric }: CellProps) {
  const [draft, setDraft] = useState(saved);
  useEffect(() => setDraft(saved), [saved]);
  return (
    <input
      aria-label={label}
      title={numeric ? undefined : saved}
      inputMode={numeric ? "decimal" : undefined}
      className={`${fieldClass} !border-muted/30 ${numeric ? "text-right tabular-nums" : ""}`}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== saved && onCommit(draft, () => setDraft(saved))}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(saved);
      }}
    />
  );
}

type ValueProps<T> = { label: string; value: T; onSave: (value: T) => void };

const TextCell = ({ label, value, onSave }: ValueProps<string>) => (
  <Cell label={label} saved={value} onCommit={(text) => onSave(text.trim())} />
);

const NumberCell = ({ label, value, onSave }: ValueProps<number | null>) => (
  <Cell
    numeric
    label={label}
    saved={value === null ? "" : formatPlain(value)}
    onCommit={(text, reset) => {
      const parsed = parseNumber(text);
      // Not a number, or the same number written differently: keep what was saved.
      if ((parsed === null && text.trim()) || parsed === value) reset();
      else onSave(parsed);
    }}
  />
);
