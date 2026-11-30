import { useState } from "react";
import { CURRENCIES, type Currency } from "@/lib/pricing";
import type { Reading, ReadTable, Role } from "@/server/reader";
import { useDash } from "./i18n";
import { Button, Field, fieldClass } from "./ui";

// What people can choose from; "flag" (a feature shown as a mark) is offered only where the file has such a column.
const CHOICES: Role[] = [
  "name", "code", "price", "roll", "total", "normal", "width", "rollM", "kind", "composition", "features", "extra", "note", "ignore",
];

/** A table is of no use without something to call the product by and a price. */
const incomplete = ({ columns }: ReadTable) =>
  !columns.some((c) => c.role === "name" || c.role === "code") ||
  !columns.some((c) => c.role === "price" || c.role === "roll" || c.role === "total");

type Props = {
  reading: Reading;
  busy: boolean;
  onRead: (mapping: { roles: Record<string, Role[]>; currency: Currency }) => void;
};

/** Shows how the file's columns were understood and lets people correct them. */
export default function ColumnCheck({ reading, busy, onRead }: Props) {
  const { t } = useDash();
  const [roles, setRoles] = useState<Record<string, Role[]>>(() =>
    Object.fromEntries(reading.tables.map((table) => [table.id, table.columns.map((c) => c.role)]))
  );
  const [currency, setCurrency] = useState<Currency>(reading.currency);
  const doubtful = reading.currencyGuessed || reading.tables.some(incomplete);
  const [open, setOpen] = useState(doubtful);

  return (
    <section className="border border-sand bg-linen p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-medium">{t.columns.title}</h2>
          <p className="text-base text-muted">{doubtful ? t.columns.doubtful : t.columns.sure}</p>
        </div>
        <Button tone="line" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t.calc.close : t.columns.show}
        </Button>
      </div>

      {open && (
        <div className="mt-5 space-y-6">
          <div className="max-w-sm">
            <Field label={t.columns.currency}>
              <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className={fieldClass}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {t.settings.currency[c]}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <p className="text-base">{t.columns.help}</p>
          {reading.tables.map((table) => (
            <div key={table.id}>
              <p className="mb-2 text-base text-muted">
                {t.columns.page} {table.pages} · {table.rows} {t.columns.rows}
              </p>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {table.columns.map((column, i) =>
                  column.samples.length || column.role === "flag" ? (
                    <div key={i} className="w-56 shrink-0 border border-sand bg-white p-3">
                      <p className="min-h-6 truncate text-base font-medium" title={column.header}>
                        {column.header || "—"}
                      </p>
                      <ul className="mt-1 min-h-[4.5rem] text-base text-muted">
                        {column.samples.map((s) => (
                          <li key={s} className="truncate" title={s}>
                            {s}
                          </li>
                        ))}
                      </ul>
                      <select
                        aria-label={`${column.header || i + 1}: ${t.columns.title}`}
                        value={roles[table.id][i]}
                        onChange={(e) =>
                          setRoles((all) => ({
                            ...all,
                            [table.id]: all[table.id].map((r, n) => (n === i ? (e.target.value as Role) : r)),
                          }))
                        }
                        className={`${fieldClass} mt-2`}
                      >
                        {(column.role === "flag" ? [...CHOICES, column.role] : CHOICES).map((r) => (
                          <option key={r} value={r}>
                            {t.columns.roles[r]}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null
                )}
              </div>
            </div>
          ))}
          <Button disabled={busy} onClick={() => onRead({ roles, currency })} className="!min-h-14 text-lg">
            {t.columns.again}
          </Button>
        </div>
      )}
    </section>
  );
}
