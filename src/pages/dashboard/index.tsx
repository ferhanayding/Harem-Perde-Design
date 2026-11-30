import type { InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { useRouter } from "next/router";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import Calculator, { CALC_WIDTH, calcTotal, type CalcLine, type CalcView } from "@/dashboard/Calculator";
import { useDash } from "@/dashboard/i18n";
import PriceTable, { type Row, type Sort } from "@/dashboard/PriceTable";
import PricingBar from "@/dashboard/PricingBar";
import Shell from "@/dashboard/Shell";
import { Button, Field, fieldClass, Input } from "@/dashboard/ui";
import { baseCost, changeFactor, fold, formatNumber, formatPlain, KINDS, round2, salePrice, toAzn } from "@/lib/pricing";
import { guarded } from "@/server/auth";
import { loadCatalog } from "@/server/catalog";
import type { PageWithOptions } from "../_app";

export const getServerSideProps = guarded("any", async (user) => ({
  props: { catalog: await loadCatalog(user.role) },
}));

const Prices = ({ user, catalog }: InferGetServerSidePropsType<typeof getServerSideProps>) => {
  const { t } = useDash();
  const router = useRouter();
  const [pricing, setPricing] = useState(catalog.role === "admin" ? catalog.pricing : null);
  const [multiplier, setMultiplier] = useState<number | null>(pricing?.multiplier ?? null);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [sort, setSort] = useState<Sort>(null);
  const [calcOpen, setCalcOpen] = useState(false);
  const [lines, setLines] = useState<CalcLine[]>([]);
  const nextKey = useRef(1);
  const isAdmin = catalog.role === "admin";

  // The chosen company and list live in the address, so the back button and shared links work.
  const company = catalog.suppliers.find((s) => String(s.id) === router.query.firma) ?? null;
  const companyLists = company ? catalog.lists.filter((l) => l.supplierId === company.id) : [];
  const list = companyLists.find((l) => String(l.id) === router.query.liste) ?? null;
  const go = (firma: number | null, liste: number | null = null) => {
    setKind("");
    setSort(null);
    void router.push(
      { pathname: "/dashboard", query: { ...(firma && { firma }), ...(liste && { liste }) } },
      undefined,
      { shallow: true, scroll: false }
    );
  };

  const rows = useMemo<Row[]>(() => {
    const names = new Map(catalog.suppliers.map((s) => [s.id, s.name]));
    if (catalog.role === "worker") return catalog.rows.map((r) => ({ ...r, supplier: names.get(r.supplierId)! }));
    const times = multiplier && multiplier > 0 ? multiplier : pricing!.multiplier;
    const factors = new Map(catalog.suppliers.map((s) => [s.id, changeFactor(pricing!.changes, s.id)]));
    return catalog.rows.map((source) => {
      const base = baseCost(source, pricing!.basis);
      const rate = pricing!.rates[source.currency];
      return {
        id: source.id,
        supplierId: source.supplierId,
        listId: source.listId,
        supplier: names.get(source.supplierId)!,
        code: source.code,
        name: source.name,
        kind: source.kind,
        composition: source.composition,
        features: source.features,
        extra: source.extra,
        widthCm: source.widthCm,
        unit: base?.unit ?? "m",
        sale: base && salePrice(base.amount, rate, times * factors.get(source.supplierId)!),
        admin: { source, base, azn: base && toAzn(base.amount, rate) },
      };
    });
  }, [catalog, pricing, multiplier]);

  const index = useMemo(() => {
    const names = new Map(catalog.suppliers.map((s) => [s.id, s.name]));
    return new Map(
      catalog.rows.map((r) => {
        const kindName = r.kind ? t.kinds[r.kind] : "";
        const product = fold(`${r.name} ${r.code}`);
        const company = `${product} ${fold(names.get(r.supplierId) ?? "")}`;
        const details = [kindName, r.composition, r.features, r.widthCm ?? "", ...Object.values(r.extra)];
        // " fancy": so that a search can ask for the beginning of a word.
        return [r.id, { product: ` ${product}`, company: ` ${company}`, all: ` ${company} ${fold(details.join(" "))}` }];
      })
    );
  }, [catalog, t]);

  // Some factories print the same product in two of their lists; "all products" shows it once.
  const everything = useMemo(() => {
    const seen = new Set<string>();
    return rows.filter((r) => {
      const key = [r.supplierId, fold(r.name), fold(r.code), r.widthCm, r.sale, r.unit].join("|");
      return !seen.has(key) && seen.add(key);
    });
  }, [rows]);

  const scope = useMemo(
    () => (company ? rows.filter((r) => r.supplierId === company.id && (!list || r.listId === list.id)) : everything),
    [rows, everything, company, list]
  );
  const kinds = useMemo(() => KINDS.filter((k) => scope.some((r) => r.kind === k)), [scope]);

  const deferredSearch = useDeferredValue(search);
  const visible = useMemo(() => {
    const typed = fold(deferredSearch).trim().replace(/\s+/g, " ");
    const words = typed.split(" ").filter(Boolean);
    const kindRows = kind ? scope.filter((row) => row.kind === kind) : scope;
    const matching = (where: "product" | "company" | "all", before: string) =>
      kindRows.filter((row) => words.every((word) => index.get(row.id)![where].includes(before + word)));
    // "fancy" means the product called FANCY, not every fabric with fancy yarn in it: the composition and the like
    // are searched only when no product and no company has such a name.
    const found = !words.length
      ? [...kindRows]
      : ([["product", " "], ["product", ""], ["company", " "], ["company", ""], ["all", " "], ["all", ""]] as const).reduce<Row[]>(
          (rows, [where, before]) => (rows.length ? rows : matching(where, before)),
          []
        );
    // "All products" reads as one alphabetical list; a company's table keeps the order of its own price list.
    const by = sort ?? (company ? null : { key: "name" as const, down: false });
    if (!by) return found;
    const way = by.down ? -1 : 1;
    const { compare } = new Intl.Collator("tr", { numeric: true });
    return found.sort((a, b) => {
      if (by.key !== "sale") {
        // What begins with the typed text first, names before bare code numbers.
        const begins = typed && !sort ? Number(!fold(a.name).startsWith(typed)) - Number(!fold(b.name).startsWith(typed)) : 0;
        if (begins) return begins;
        const digits = Number(/^\d/.test(a[by.key])) - Number(/^\d/.test(b[by.key]));
        return way * (digits || compare(a[by.key], b[by.key]));
      }
      // Products without a price stay at the end in both directions.
      if (a.sale === null || b.sale === null) return Number(a.sale === null) - Number(b.sale === null);
      return way * (a.sale - b.sale);
    });
  }, [scope, index, deferredSearch, kind, sort, company]);

  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const r of rows) map.set(r.supplierId, (map.get(r.supplierId) ?? 0) + 1);
    return map;
  }, [rows]);

  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const calcLines: CalcView[] = lines.map((line) => {
    const row = line.productId === null ? undefined : byId.get(line.productId);
    return { ...line, current: row?.sale ?? null, cost: row?.admin?.azn ?? null };
  });
  const picked = new Set(lines.map((l) => l.productId));
  const total = calcTotal(calcLines);

  const addLine = (row: Row | null) => {
    setLines((all) => [
      ...all,
      {
        key: nextKey.current++,
        productId: row?.id ?? null,
        label: row ? [row.supplier, [row.name, row.code].filter(Boolean).join(" ")].join(" · ") : "",
        unit: row?.unit ?? "m",
        amount: null,
        price: null,
      },
    ]);
    setCalcOpen(true);
  };
  const togglePick = (row: Row) =>
    picked.has(row.id) ? setLines((all) => all.filter((l) => l.productId !== row.id)) : addLine(row);

  if (!rows.length)
    return (
      <Shell user={user} title={t.nav.prices}>
        <div className="border border-sand bg-white px-5 py-16 text-center">
          <p className="text-lg">{t.prices.noneYet}</p>
          {isAdmin && (
            <Link href="/dashboard/lists" className="mt-5 inline-flex h-14 items-center bg-ink px-6 text-lg font-medium text-linen">
              {t.prices.addFirst}
            </Link>
          )}
        </div>
      </Shell>
    );

  const navItem = (id: number | null, label: string, count: number) => {
    const active = (company?.id ?? null) === id;
    return (
      <li key={id ?? "all"}>
        <button
          type="button"
          aria-current={active ? "page" : undefined}
          onClick={() => go(id)}
          className={`flex min-h-12 w-full items-center justify-between gap-3 px-3 py-1 text-left text-lg ${
            active ? "bg-ink font-medium text-linen" : "hover:bg-sand"
          }`}
        >
          {label}
          <span className={`text-base tabular-nums ${active ? "text-linen/80" : "text-muted"}`}>{count}</span>
        </button>
      </li>
    );
  };

  const shownLists = list ? [list] : companyLists;
  // Everything in force on the prices shown, as one percentage; only admins see why prices differ from × multiplier.
  const change = pricing ? round2((changeFactor(pricing.changes, company?.id ?? 0) - 1) * 100) : 0;

  return (
    <Shell user={user} title={company?.name ?? t.prices.everything}>
      <div
        style={{ "--calc": CALC_WIDTH } as React.CSSProperties}
        className={`transition-[padding] duration-300 ease-soft ${calcOpen ? "lg:pr-[calc(var(--calc)-1rem)]" : ""}`}
      >
        {pricing && (
          <PricingBar
            saved={pricing}
            multiplier={multiplier}
            onMultiplier={setMultiplier}
            onSaved={(next) => {
              setPricing(next);
              setMultiplier(next.multiplier);
            }}
          />
        )}

        <div className={`grid gap-x-8 lg:grid-cols-[14rem_minmax(0,1fr)] ${isAdmin ? "mt-5" : ""}`}>
          <nav aria-label={t.prices.companies} className="hidden lg:block">
            <div className="sticky top-4 max-h-[calc(100svh-2rem)] overflow-y-auto">
              <ul>
                {navItem(null, t.prices.everything, everything.length)}
                <li className="px-3 pb-1 pt-5 text-base text-muted">{t.prices.companies}</li>
                {catalog.suppliers.map((s) => navItem(s.id, s.name, counts.get(s.id) ?? 0))}
              </ul>
            </div>
          </nav>

          <div className="min-w-0 [container-type:inline-size]">
            {/* On small screens one big choice instead of the side list. */}
            <div className="mb-4 lg:hidden">
              <Field label={t.prices.pickCompany}>
                <select
                  value={company?.id ?? ""}
                  onChange={(e) => go(e.target.value ? Number(e.target.value) : null)}
                  className={`${fieldClass} !h-14 text-lg`}
                >
                  <option value="">{t.prices.everything}</option>
                  {catalog.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <h1 className="font-serif text-4xl leading-none">{company?.name ?? t.prices.everything}</h1>
              {company && (
                <ul className="flex flex-wrap gap-x-6 text-base text-muted">
                  {shownLists.map((l) => (
                    <li key={l.id}>
                      {companyLists.length > 1 && !list && `${l.title} `}
                      {l.dated && <span className="tabular-nums">{l.dated.split("-").reverse().join(".")} </span>}
                      {l.fileId && (
                        <a
                          href={`/api/dashboard/files/${l.fileId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-ink underline underline-offset-4"
                        >
                          {t.prices.openFile}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {change !== 0 && (
              <p className="mt-2 text-base text-accent">
                {t.changes.net(t.percent(formatPlain(Math.abs(change), 2)), change > 0)}{" "}
                <Link href="/dashboard/changes" className="underline underline-offset-4">
                  {t.prices.edit}
                </Link>
              </p>
            )}

            {companyLists.length > 1 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {[null, ...companyLists].map((l) => {
                  const active = (list?.id ?? null) === (l?.id ?? null);
                  return (
                    <button
                      key={l?.id ?? "all"}
                      type="button"
                      aria-pressed={active}
                      onClick={() => go(company!.id, l?.id ?? null)}
                      className={`h-12 px-4 text-base font-medium ${
                        active ? "bg-ink text-linen" : "border border-muted/50 bg-white hover:border-ink"
                      }`}
                    >
                      {l?.title ?? t.prices.allLists}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="sticky top-0 z-20 bg-paper pb-3 pt-4">
              <div className="flex flex-col gap-2 cq-lg:flex-row">
                <div className="relative flex-1">
                  <Input
                    type="text"
                    role="searchbox"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t.prices.search}
                    aria-label={t.prices.search}
                    spellCheck={false}
                    className={`!h-14 text-lg ${search ? "pr-28" : ""}`}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="absolute inset-y-1 right-1 px-3 text-base font-medium text-accent underline underline-offset-4"
                    >
                      {t.calc.clear}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {kinds.length > 1 && (
                    <select
                      value={kind}
                      onChange={(e) => setKind(e.target.value)}
                      aria-label={t.prices.kind}
                      className={`${fieldClass} !h-14 !w-auto flex-1 basis-40 text-lg cq-lg:!w-60 cq-lg:flex-none cq-lg:basis-auto`}
                    >
                      <option value="">{t.prices.allKinds}</option>
                      {kinds.map((k) => (
                        <option key={k} value={k}>
                          {t.kinds[k]}
                        </option>
                      ))}
                    </select>
                  )}
                  <Button
                    className="!min-h-14 grow text-lg cq-lg:grow-0"
                    aria-expanded={calcOpen}
                    onClick={() => setCalcOpen((open) => !open)}
                  >
                    {t.calc.open}
                    {total > 0 && <span className="border-l border-linen/40 pl-3 tabular-nums">{formatNumber(total)} ₼</span>}
                  </Button>
                </div>
              </div>
              <p aria-live="polite" className="mt-2 text-base tabular-nums text-muted">
                {visible.length} {t.prices.count}
              </p>
            </div>

            <PriceTable
              key={`${company?.id}-${list?.id}-${kind}-${deferredSearch}`}
              rows={visible}
              view={company ? "company" : "all"}
              isAdmin={isAdmin}
              basis={pricing?.basis ?? "cut"}
              picked={picked}
              onPick={togglePick}
              sort={sort}
              onSort={setSort}
            />
          </div>
        </div>
      </div>

      <Calculator
        lines={calcLines}
        open={calcOpen}
        onOpen={setCalcOpen}
        onChange={(key, patch) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)))}
        onRemove={(key) => setLines((all) => all.filter((l) => l.key !== key))}
        onAddCustom={() => addLine(null)}
        onClear={() => setLines([])}
        showCost={isAdmin}
      />
    </Shell>
  );
};

(Prices as PageWithOptions).standalone = true;
export default Prices;
