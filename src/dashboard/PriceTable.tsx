import { useState, type ReactNode } from "react";
import { formatExtra } from "@/lib/extra";
import { formatMoney, formatNumber, formatPlain, type Base, type Basis, type SaleUnit } from "@/lib/pricing";
import type { AdminRow, StaffRow } from "@/server/catalog";
import { useDash } from "./i18n";
import { Button } from "./ui";

export type Row = Pick<
  StaffRow,
  "id" | "supplierId" | "listId" | "code" | "name" | "kind" | "composition" | "features" | "extra" | "widthCm" | "sale"
> & {
  supplier: string;
  unit: SaleUnit;
  /** Present for admins only. */
  admin?: { source: AdminRow; base: Base | null; azn: number | null };
};

export type SortKey = "name" | "supplier" | "sale";
export type Sort = { key: SortKey; down: boolean } | null;

const PAGE_SIZE = 60;

type Props = {
  rows: Row[];
  /** "all": name and prices of everything. "company": every column the company's list has. */
  view: "all" | "company";
  isAdmin: boolean;
  /** Which list price sales are based on; only meaningful for admins. */
  basis: Basis;
  picked: Set<number | null>;
  onPick: (row: Row) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
};

type Column = {
  id: string;
  label: string;
  right?: boolean;
  sort?: SortKey;
  className?: string;
  cell: (row: Row) => ReactNode;
};

// Columns appear as the table gets room for them (see cq-* in tailwind.config.js); until then they stand under the name.
// Below cq-sm every product is a small card: name on top, price and button under it.
const SM = { column: "hidden cq-sm:table-cell", inline: "cq-sm:hidden" };
const MD = { column: "hidden cq-md:table-cell", inline: "cq-md:hidden" };
const LG = { column: "hidden cq-lg:table-cell", inline: "cq-lg:hidden" };
const XL = { column: "hidden cq-xl:table-cell", inline: "cq-xl:hidden" };

/** Mount with a `key` that changes with the search, so paging starts over. */
export default function PriceTable({ rows, view, isAdmin, basis, picked, onPick, sort, onSort }: Props) {
  const { t } = useDash();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const any = (test: (row: Row) => unknown) => rows.some(test);
  const per = (unit: SaleUnit) => <span className="text-base font-normal text-muted"> {t.perUnit[unit]}</span>;
  const company = view === "company";

  const columns: Column[] = [
    { id: "name", label: t.prices.product, sort: "name", className: "block cq-sm:table-cell", cell: (row) => <NameCell row={row} company={company} /> },
  ];
  if (!company)
    columns.push({ id: "supplier", label: t.prices.supplier, sort: "supplier", className: MD.column, cell: (r) => r.supplier });
  if (company) {
    if (any((r) => r.kind))
      columns.push({ id: "kind", label: t.prices.kind, className: MD.column, cell: (r) => r.kind && t.kinds[r.kind] });
    if (any((r) => r.composition))
      columns.push({ id: "composition", label: t.prices.composition, className: `${LG.column} min-w-[9rem]`, cell: (r) => r.composition });
    if (any((r) => r.features))
      columns.push({ id: "features", label: t.prices.features, className: `${LG.column} min-w-[7rem]`, cell: (r) => r.features });
    // Columns only this factory has, under its own headings.
    for (const label of new Set(rows.flatMap((r) => Object.keys(r.extra))))
      columns.push({ id: `extra-${label}`, label, className: XL.column, cell: (r) => r.extra[label] });
    if (any((r) => r.widthCm !== null))
      columns.push({
        id: "width",
        label: t.prices.width,
        right: true,
        className: MD.column,
        cell: (r) => (r.widthCm === null ? "" : `${formatPlain(r.widthCm)} ${t.cm}`),
      });
  }
  if (isAdmin) {
    // First the price exactly as the factory lists it, in its own currency; manat and the sale price follow.
    columns.push({
      id: "metre",
      label: t.prices.metre,
      right: true,
      className: SM.column,
      cell: ({ admin }) =>
        admin!.base && (
          <>
            {formatMoney(admin!.base.amount, admin!.source.currency)}
            {admin!.base.unit !== "m" && per(admin!.base.unit)}
            {admin!.base.from && (
              <span className="block text-sm text-muted">
                {admin!.base.from === "roll" ? t.prices.fromRoll : t.prices.fromM2}
              </span>
            )}
          </>
        ),
    });
    // Lists with two prices also show the one the sale is not based on.
    const both = company && any((r) => r.admin!.source.rollPrice !== null);
    if (both && (basis === "cut" || any((r) => r.admin!.source.rollBasis === "roll" && r.admin!.source.rollPrice !== null)))
      columns.push({
        id: "roll",
        label: t.prices.roll,
        right: true,
        className: `${XL.column} text-muted`,
        cell: ({ admin }) => {
          const { rollPrice, rollBasis, rollM, currency } = admin!.source;
          return (
            <>
              {rollPrice !== null && formatMoney(rollPrice, currency)}
              {rollPrice !== null && rollBasis === "roll" && per("roll")}
              {rollM !== null && <span className="block text-sm">{formatPlain(rollM)} m</span>}
            </>
          );
        },
      });
    if (both && basis === "roll")
      columns.push({
        id: "cut",
        label: t.prices.cut,
        right: true,
        className: `${XL.column} text-muted`,
        cell: ({ admin }) => admin!.source.price !== null && formatMoney(admin!.source.price, admin!.source.currency),
      });
    columns.push({
      id: "azn",
      label: t.prices.metreAzn,
      right: true,
      className: SM.column,
      cell: ({ admin }) => admin!.azn !== null && `${formatNumber(admin!.azn)} ₼`,
    });
  }

  return (
    <>
      <div className="relative overflow-x-auto border border-sand bg-white">
        <table className="block w-full border-collapse text-left text-base cq-sm:table">
          <thead className="block border-b-2 border-ink/70 cq-sm:table-header-group">
            <tr className="flex justify-between bg-white cq-sm:table-row">
              {columns.map((column) => (
                <HeadCell key={column.id} column={column} sort={sort} onSort={onSort} />
              ))}
              {/* However many columns a list has, the sale price and its button stay in view. */}
              <HeadCell
                column={{ id: "sale", label: t.prices.sale, sort: "sale", right: true, className: "bg-inherit cq-sm:sticky cq-sm:right-0 cq-md:pr-[9.75rem]", cell: () => null }}
                sort={sort}
                onSort={onSort}
              />
            </tr>
          </thead>
          <tbody className="block divide-y divide-sand cq-sm:table-row-group">
            {rows.slice(0, limit).map((row) => {
              const on = picked.has(row.id);
              return (
                <tr key={row.id} className={`block cq-sm:table-row ${on ? "bg-sand" : "bg-white even:bg-paper hover:bg-linen"}`}>
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={`px-3 py-3 ${column.right ? "whitespace-nowrap text-right tabular-nums" : "leading-snug"} ${column.className ?? ""}`}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                  <td className="block bg-inherit px-3 pb-3 cq-sm:sticky cq-sm:right-0 cq-sm:table-cell cq-sm:py-2 cq-sm:pl-2">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 cq-sm:flex-col cq-sm:items-end cq-md:flex-row cq-md:flex-nowrap cq-md:items-center cq-md:justify-end">
                      <span className="whitespace-nowrap text-xl font-medium tabular-nums">
                        {row.sale === null ? (
                          <span className="text-base font-normal text-muted">{t.prices.noPrice}</span>
                        ) : (
                          <>
                            {formatNumber(row.sale)} ₼{per(row.unit)}
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => onPick(row)}
                        aria-pressed={on}
                        aria-label={`${on ? t.prices.inCalc : t.prices.addCalc}: ${row.name || row.code}`}
                        className={`h-11 w-32 border text-base font-medium ${
                          on ? "border-ink bg-ink text-linen" : "border-muted/60 bg-white hover:border-ink"
                        }`}
                      >
                        {on ? `✓ ${t.prices.inCalc}` : t.prices.addCalc}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p className="px-5 py-14 text-center text-lg text-muted">{t.prices.none}</p>}
      </div>
      <div className="flex min-h-24 items-start justify-center py-5">
        {rows.length > limit && (
          <Button tone="line" className="!min-h-14 !px-8 text-lg" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
            {t.prices.more} ({rows.length - limit})
          </Button>
        )}
      </div>
    </>
  );
}

function HeadCell({ column, sort, onSort }: { column: Column; sort: Sort; onSort: (sort: Sort) => void }) {
  const active = sort?.key === column.sort && column.sort !== undefined;
  return (
    <th
      scope="col"
      aria-sort={column.sort ? (active ? (sort!.down ? "descending" : "ascending") : "none") : undefined}
      className={`h-14 px-3 align-middle text-base font-medium ${column.right ? "text-right" : ""} ${column.className ?? ""} !text-ink`}
    >
      {column.sort ? (
        <button
          type="button"
          onClick={() => {
            const key = column.sort!;
            onSort(!active ? { key, down: false } : sort!.down ? null : { key, down: true });
          }}
          className="inline-flex min-h-12 items-center gap-1 text-inherit hover:underline"
        >
          {column.label}
          <span aria-hidden="true" className="w-4 text-muted">
            {active ? (sort!.down ? "↓" : "↑") : "↕"}
          </span>
        </button>
      ) : (
        column.label
      )}
    </th>
  );
}

/** Columns that do not fit stand under the name. */
function NameCell({ row, company }: { row: Row; company: boolean }) {
  const { t } = useDash();
  const { admin } = row;
  const small = (text: ReactNode, hideFrom: string) =>
    text ? <span className={`${hideFrom} after:content-['_·_'] last:after:content-none`}>{text}</span> : null;

  return (
    <div className="min-w-[6rem] [overflow-wrap:anywhere] cq-sm:min-w-[9rem]">
      <p className="text-lg font-medium leading-snug">
        {row.name || row.code}
        {row.name && row.code && <span className="ml-2 text-base font-normal text-muted">{row.code}</span>}
      </p>
      <p className="text-base leading-snug text-muted">
        {/* In the order they become columns, so the last one shown never ends with a separator. */}
        {admin?.base && small(formatMoney(admin.base.amount, admin.source.currency), SM.inline)}
        {admin?.azn != null && small(`${formatNumber(admin.azn)} ₼`, SM.inline)}
        {!company && small(row.supplier, MD.inline)}
        {company && small(row.widthCm !== null && `${formatPlain(row.widthCm)} ${t.cm}`, MD.inline)}
        {company && small(row.kind && t.kinds[row.kind], MD.inline)}
        {company && small(row.composition, LG.inline)}
        {company && small(row.features, LG.inline)}
        {company && small(formatExtra(row.extra), XL.inline)}
      </p>
      {company && admin?.source.note && <p className="text-base leading-snug text-accent">{admin.source.note}</p>}
    </div>
  );
}
