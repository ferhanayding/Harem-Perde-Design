import type { InferGetServerSidePropsType } from "next";
import { useRouter } from "next/router";
import { useState, type ReactNode } from "react";
import { api, errorCode } from "@/dashboard/api";
import { useDash, type ErrorCode } from "@/dashboard/i18n";
import Shell from "@/dashboard/Shell";
import { Button, ConfirmDelete, DoneText, ErrorText, fieldClass, NumberInput, PageTitle } from "@/dashboard/ui";
import { baseCost, changeFactor, formatNumber, formatPlain, salePrice } from "@/lib/pricing";
import { guarded } from "@/server/auth";
import { loadCatalog, loadChanges, type Change } from "@/server/catalog";
import type { PageWithOptions } from "../_app";

const QUICK = [5, 10, 15, 20];
const EXAMPLES = 3;

/** Today's sale price of one product, not rounded yet. */
type Example = { id: number; name: string; raw: number };
type Props = {
  companies: { id: number; name: string; count: number; examples: Example[] }[];
  changes: Change[];
};

export const getServerSideProps = guarded<Props>("admin", async () => {
  const catalog = await loadCatalog("admin");
  if (catalog.role !== "admin") return { notFound: true as const };
  const { pricing } = catalog;
  // A few products per company for the preview.
  const companies = catalog.suppliers.map((s) => {
    const rows = catalog.rows.filter((r) => r.supplierId === s.id);
    const factor = pricing.multiplier * changeFactor(pricing.changes, s.id);
    const examples = rows.flatMap((r): Example[] => {
      const base = baseCost(r, pricing.basis);
      if (!base) return [];
      return [{ id: r.id, name: [r.name, r.code].filter(Boolean).join(" "), raw: base.amount * pricing.rates[r.currency] * factor }];
    });
    return { ...s, count: rows.length, examples: examples.slice(0, EXAMPLES) };
  });
  return { props: { companies, changes: await loadChanges() } };
});

const Changes = ({ user, companies, changes }: InferGetServerSidePropsType<typeof getServerSideProps>) => {
  const { t } = useDash();
  const router = useRouter();
  // Nothing is chosen beforehand, so nobody changes every price by accident.
  const [scope, setScope] = useState<"all" | "one" | null>(null);
  const [companyId, setCompanyId] = useState("");
  const [way, setWay] = useState<1 | -1 | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState<ErrorCode | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);

  const company = companies.find((c) => String(c.id) === companyId) ?? null;
  const affected = scope === "all" ? companies : scope === "one" && company ? [company] : [];
  const count = affected.reduce((sum, c) => sum + c.count, 0);
  const limit = way === -1 ? 95 : 500;
  const signed = way && percent && percent > 0 && percent <= limit ? way * percent : null;
  // One product of each of the first companies, or the first products of the chosen one.
  const examples = affected
    .flatMap((c) => (scope === "all" ? c.examples.slice(0, 1) : c.examples).map((e) => ({ ...e, name: `${c.name} · ${e.name}` })))
    .slice(0, EXAMPLES);
  const ready = signed !== null && affected.length > 0;

  const percentText = (n: number) => t.percent(formatPlain(Math.abs(n), 2));
  const describe = (c: { supplier: string | null; percent: number }) =>
    t.changes.line(c.supplier ?? t.changes.everyone, percentText(c.percent), c.percent > 0);

  const run = async (work: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setDone("");
    try {
      await work();
      await router.replace(router.asPath, undefined, { scroll: false });
      setDone(message);
      setScope(null);
      setCompanyId("");
      setWay(null);
      setPercent(null);
      setRemoving(null);
    } catch (e) {
      setError(errorCode(e));
    }
    setBusy(false);
  };

  const choice = (active: boolean, onClick: () => void, title: string, text?: string) => (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-16 flex-1 basis-52 border-2 px-5 py-3 text-left ${
        active ? "border-ink bg-ink text-linen" : "border-muted/40 bg-white hover:border-ink"
      }`}
    >
      <span className="block text-xl font-medium">
        {active ? "✓ " : ""}
        {title}
      </span>
      {text && <span className={`block text-base ${active ? "text-linen/85" : "text-muted"}`}>{text}</span>}
    </button>
  );

  return (
    <Shell user={user} title={t.nav.changes}>
      <div className="max-w-4xl">
        <PageTitle text={t.changes.text}>{t.nav.changes}</PageTitle>

        <div className="mt-6 space-y-8 border border-sand bg-linen p-5 sm:p-6">
          <Step n={1} title={t.changes.which}>
            <div className="flex flex-wrap gap-3">
              {choice(scope === "all", () => setScope("all"), t.changes.everyone, `${companies.length} ${t.changes.companies}`)}
              {choice(scope === "one", () => setScope("one"), t.changes.one)}
            </div>
            {scope === "one" && (
              <select
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                aria-label={t.changes.one}
                className={`${fieldClass} mt-3 !h-14 text-lg`}
              >
                <option value="">{t.changes.pick}</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.count} {t.prices.count})
                  </option>
                ))}
              </select>
            )}
          </Step>

          <Step n={2} title={t.changes.what}>
            <div className="flex flex-wrap gap-3">
              {choice(way === 1, () => setWay(1), t.changes.up, t.changes.upText)}
              {choice(way === -1, () => setWay(-1), t.changes.down, t.changes.downText)}
            </div>
          </Step>

          <Step n={3} title={t.changes.howMuch}>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-2xl font-medium">
                %
                <NumberInput
                  value={percent}
                  onValue={setPercent}
                  aria-label={t.changes.howMuch}
                  placeholder="0"
                  className="!h-14 !w-28 text-center !text-2xl font-medium"
                />
              </label>
              {QUICK.map((n) => (
                <Button key={n} tone={percent === n ? "solid" : "line"} className="!min-h-14 text-lg" onClick={() => setPercent(n)}>
                  {t.percent(String(n))}
                </Button>
              ))}
            </div>
            {way && percent !== null && percent > limit && <p className="mt-3 text-base text-accent">{t.errors.number}</p>}
          </Step>

          {ready && (
            <Step n={4} title={t.changes.check}>
              <p className="text-xl font-medium">
                {t.changes.summary(company && scope === "one" ? company.name : t.changes.everyone, count, percentText(signed), signed > 0)}
              </p>
              <p className="mt-3 text-base text-muted">{t.changes.examples}</p>
              <ul className="mt-2 divide-y divide-sand border border-sand bg-white">
                {examples.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-6 px-4 py-3 text-lg">
                    <span>{e.name}</span>
                    <span className="tabular-nums">
                      <span className="text-muted">{formatNumber(salePrice(e.raw, 1, 1))} ₼ →</span>{" "}
                      <b className="font-medium">{formatNumber(salePrice(e.raw, 1, 1 + signed / 100))} ₼</b>
                    </span>
                  </li>
                ))}
              </ul>
              <Button
                className="mt-4 !min-h-16 w-full text-xl sm:w-auto sm:!px-10"
                disabled={busy}
                onClick={() =>
                  run(
                    () => api("POST", "price-changes", { supplierId: scope === "all" ? null : company!.id, percent: signed }),
                    `${describe({ supplier: scope === "all" ? null : company!.name, percent: signed })}. ${t.changes.applied}`
                  )
                }
              >
                {t.changes.apply}
              </Button>
            </Step>
          )}
        </div>

        <div className="mt-5 space-y-3">
          <ErrorText code={error} />
          {done && <DoneText>{done}</DoneText>}
        </div>

        <h2 className="mt-10 font-serif text-3xl">{t.changes.active}</h2>
        {!changes.length && <p className="mt-2 text-lg text-muted">{t.changes.none}</p>}
        <ul className="mt-3 divide-y divide-sand border-y border-sand empty:hidden">
          {changes.map((c) => (
            <li key={c.id} className="py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xl font-medium">{describe(c)}</p>
                  <p className="text-base text-muted">
                    {c.date} · {c.by}
                  </p>
                </div>
                {removing !== c.id && (
                  <Button tone="danger" onClick={() => setRemoving(c.id)}>
                    {t.changes.remove}
                  </Button>
                )}
              </div>
              {removing === c.id && (
                <ConfirmDelete
                  title={t.changes.removeTitle}
                  label={t.changes.remove}
                  onCancel={() => setRemoving(null)}
                  onConfirm={() => run(() => api("DELETE", `price-changes/${c.id}`), t.changes.removed)}
                >
                  {describe(c)}. {t.changes.removeText}
                </ConfirmDelete>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
};

const Step = ({ n, title, children }: { n: number; title: string; children: ReactNode }) => (
  <section>
    <h2 className="mb-3 flex items-center gap-3 text-xl font-medium">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-ink text-lg text-linen">{n}</span>
      {title}
    </h2>
    {children}
  </section>
);

(Changes as PageWithOptions).standalone = true;
export default Changes;
