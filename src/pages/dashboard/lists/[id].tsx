import type { InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { api, errorCode } from "@/dashboard/api";
import ColumnCheck from "@/dashboard/ColumnCheck";
import FileCheck, { openLines } from "@/dashboard/FileCheck";
import { useDash, type ErrorCode } from "@/dashboard/i18n";
import ProductEditor, { problems } from "@/dashboard/ProductEditor";
import Shell from "@/dashboard/Shell";
import StatusTag from "@/dashboard/StatusTag";
import { Button, ConfirmButton, DoneText, ErrorText, Field, fieldClass, linkButton } from "@/dashboard/ui";
import { baseCost } from "@/lib/pricing";
import { guarded } from "@/server/auth";
import { loadList, loadLists, loadProducts, loadReading, productKey, type ListSummary, type Product } from "@/server/catalog";
import { HttpError } from "@/server/http";
import type { Mapping, Reading } from "@/server/reader";
import type { PageWithOptions } from "../../_app";

const PAGE_SIZE = 50;

/** Old price of one product, matched by code + name + width. `unit` includes the currency. */
type Previous = { amount: number; unit: string };

type Props = {
  list: ListSummary;
  products: Product[];
  /** How the file's columns were understood; only while the list is a draft. */
  reading: Reading | null;
  /** Product id -> matching key. */
  keys: Record<number, string>;
  before: { id: number; products: ({ key: string } & Previous)[] }[];
  rivals: { id: number; title: string }[];
};

export const getServerSideProps = guarded<Props>("admin", async (_user, ctx) => {
  const id = Number(ctx.params?.id);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) return { notFound: true as const };
  try {
    const list = await loadList(id);
    const [products, all, reading] = await Promise.all([
      loadProducts(id),
      loadLists(),
      list.status === "draft" ? loadReading(id) : null,
    ]);
    const rivals = all.filter((l) => l.supplierId === list.supplierId && l.status === "active" && l.id !== id);
    // Prices are compared with every list of this factory that is on sale right now.
    const before = (await Promise.all(rivals.map(async (l) => [l.id, await loadProducts(l.id)] as const))).map(
      ([listId, rows]) => ({
        id: listId,
        products: rows.flatMap((p) => {
          const base = baseCost(p, "cut");
          return base ? [{ key: productKey(p), amount: base.amount, unit: `${base.unit} ${p.currency}` }] : [];
        }),
      })
    );
    const keys = Object.fromEntries(products.map((p) => [p.id, productKey(p)]));
    return { props: { list, products, reading, keys, before, rivals: rivals.map(({ id, title }) => ({ id, title })) } };
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return { notFound: true as const };
    throw error;
  }
});

type Filter = "all" | "problems" | "changed" | "fresh";

const ListPage = (props: InferGetServerSidePropsType<typeof getServerSideProps>) => {
  const { user, list, reading, keys, before, rivals } = props;
  const { t } = useDash();
  const router = useRouter();
  const [products, setProducts] = useState(props.products);
  useEffect(() => setProducts(props.products), [props.products]);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyLine, setBusyLine] = useState(false);
  const [found, setFound] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [replaces, setReplaces] = useState(rivals.length === 1 ? String(rivals[0].id) : "");
  const draft = list.status === "draft";
  // Prices in the wrong currency must not go on sale, so someone has to choose it first.
  const noCurrency = draft && !!reading?.currencyGuessed;
  // Lines of the file nobody has decided about: publishing asks once more.
  const undecided = draft ? openLines(reading?.check) : 0;

  const refresh = () => router.replace(`/dashboard/lists/${list.id}`, undefined, { scroll: false });
  const run = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      await refresh();
    } catch (e) {
      setError(errorCode(e));
    }
  };

  const read = async (mapping: Mapping = {}) => {
    setError(null);
    setFound(null);
    setBusy(true);
    choose("all");
    try {
      const { rows } = await api<{ rows: number }>("POST", `lists/${list.id}/read`, mapping);
      setFound(rows);
    } catch (e) {
      setError(errorCode(e));
    }
    await refresh();
    setBusy(false);
  };

  const publish = () =>
    run(async () => {
      await api("POST", `lists/${list.id}/publish`, { replaces: replaces ? Number(replaces) : null });
      setFound(null);
    });

  const decide = async (index: number, add: boolean) => {
    setBusyLine(true);
    choose("all");
    await run(() => api("POST", `lists/${list.id}/leftovers`, { index, add }));
    setBusyLine(false);
  };

  // Coming straight from an upload: start reading without another click.
  const started = useRef(false);
  useEffect(() => {
    if (router.query.read === "1" && draft && list.fileId && !reading && !started.current) {
      started.current = true;
      void read();
    }
  });

  const compareWith = list.status === "active" ? [] : before.filter((b) => !replaces || String(b.id) === replaces);
  const previous = new Map<string, Previous>();
  for (const old of compareWith)
    for (const { key, amount, unit } of old.products) previous.set(key, { amount, unit });
  const comparing = previous.size > 0;

  const previousOf = (p: Product) => previous.get(keys[p.id] ?? "") ?? null;
  const isChanged = (p: Product) => {
    const old = previousOf(p);
    const now = baseCost(p, "cut");
    return !!old && !!now && old.unit === `${now.unit} ${p.currency}` && Math.abs(old.amount - now.amount) > 0.0005;
  };
  const tests: Record<Filter, (p: Product) => boolean> = {
    all: () => true,
    problems: (p) => problems(p).length > 0,
    changed: isChanged,
    fresh: (p) => comparing && !previousOf(p),
  };
  const counts = Object.fromEntries(
    (Object.keys(tests) as Filter[]).map((f) => [f, products.filter(tests[f]).length])
  ) as Record<Filter, number>;
  // The row being fixed must not vanish mid-edit, so membership is decided when the filter is chosen.
  const [members, setMembers] = useState<Set<number> | null>(null);
  const shown = members ? products.filter((p) => members.has(p.id)) : products;
  const present = new Set(products.map((p) => keys[p.id]));
  const goneCount = comparing && replaces ? [...previous.keys()].filter((key) => !present.has(key)).length : 0;

  const choose = (next: Filter) => {
    setFilter(next);
    setLimit(PAGE_SIZE);
    setMembers(next === "all" ? null : new Set(products.filter(tests[next]).map((p) => p.id)));
  };

  const patch = async (id: number, change: Partial<Product>) => {
    setProducts((all) => all.map((p) => (p.id === id ? { ...p, ...change, unsure: false } : p)));
    setError(null);
    try {
      await api("PATCH", `products/${id}`, change);
    } catch (e) {
      setError(errorCode(e));
      await refresh();
    }
  };

  const remove = async (id: number) => {
    setError(null);
    try {
      await api("DELETE", `products/${id}`);
      setProducts((all) => all.filter((p) => p.id !== id));
    } catch (e) {
      setError(errorCode(e));
    }
  };

  const filters = (["all", "problems", ...(comparing ? (["changed", "fresh"] as const) : [])] as Filter[]).filter(
    (f) => f === "all" || counts[f] > 0 || f === filter
  );

  return (
    <Shell user={user} title={list.title}>
      <Link href="/dashboard/lists" className={linkButton}>
        ← {t.list.back}
      </Link>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="font-serif text-4xl leading-tight">{list.title}</h1>
        <StatusTag status={list.status} />
      </div>
      <p className="mt-1 text-lg text-muted">
        {list.supplier} · {products.length} {t.lists.products}
        {list.dated && ` · ${list.dated.split("-").reverse().join(".")}`}
      </p>

      <div className="mt-5 max-w-5xl space-y-4">
        <ErrorText code={error} />
        {busy && (
          <p role="status" className="border border-sand bg-linen px-5 py-6 text-xl">
            {t.list.reading}
          </p>
        )}
        {found !== null && !busy && <DoneText>{t.list.readDone(found)}</DoneText>}
        {draft && products.length > 0 && !busy && <p className="text-lg">{noCurrency ? t.columns.noCurrency : t.list.check}</p>}

        <div className="flex flex-wrap items-end gap-3">
          {list.status === "active" ? (
            <ConfirmButton
              tone="line"
              label={t.list.archive}
              onConfirm={() => run(() => api("DELETE", `lists/${list.id}/publish`))}
            />
          ) : (
            products.length > 0 && (
              <>
                {rivals.length > 0 && (
                  <div className="min-w-72 flex-1">
                    <Field label={t.list.replaces}>
                      <select value={replaces} onChange={(e) => setReplaces(e.target.value)} className={fieldClass}>
                        <option value="">{t.list.replacesNone}</option>
                        {rivals.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                )}
                {undecided ? (
                  <ConfirmButton
                    tone="solid"
                    label={t.list.publish}
                    disabled={busy || noCurrency}
                    className="!min-h-14 !px-8 text-lg"
                    onConfirm={publish}
                  />
                ) : (
                  <Button disabled={busy || noCurrency} className="!min-h-14 !px-8 text-lg" onClick={publish}>
                    {draft ? t.list.publish : t.list.publishAgain}
                  </Button>
                )}
              </>
            )
          )}
          {draft && list.fileId && !reading && !busy && <Button onClick={() => read()}>{t.list.read}</Button>}
          {list.fileId && (
            <a href={`/api/dashboard/files/${list.fileId}`} target="_blank" rel="noopener noreferrer" className={linkButton}>
              {t.lists.openFile}
            </a>
          )}
        </div>
      </div>

      {draft && reading && (
        <div className="mt-6 space-y-4">
          {reading.check && !busy && <FileCheck check={reading.check} busy={busyLine} onDecide={decide} />}
          <ColumnCheck key={JSON.stringify(reading.tables)} reading={reading} busy={busy} onRead={read} />
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {filters.length > 1 &&
          filters.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => choose(f)}
              className={`h-12 px-4 text-base font-medium tabular-nums ${
                filter === f ? "bg-ink text-linen" : "border border-muted/50 bg-white hover:border-ink"
              }`}
            >
              {t.list.filters[f]} {counts[f]}
            </button>
          ))}
        {goneCount > 0 && (
          <span className="px-2 text-base tabular-nums text-muted">
            {goneCount} {t.list.gone}
          </span>
        )}
        <Button
          tone="line"
          className="ml-auto"
          disabled={busy}
          onClick={() => {
            choose("all");
            setLimit(Infinity);
            void run(() => api("POST", `lists/${list.id}/products`));
          }}
        >
          + {t.list.addRow}
        </Button>
      </div>

      <div className="mt-4">
        {products.length ? (
          <>
            <p className="mb-2 text-base text-muted">{t.list.autosave}</p>
            <ProductEditor
              products={shown.slice(0, limit)}
              previousOf={comparing ? previousOf : null}
              onPatch={patch}
              onRemove={remove}
            />
          </>
        ) : (
          !busy && <p className="border border-sand bg-white px-5 py-14 text-center text-lg text-muted">{t.list.empty}</p>
        )}
      </div>
      {shown.length > limit && (
        <div className="flex justify-center py-6">
          <Button tone="line" className="!min-h-14 !px-8 text-lg" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
            {t.prices.more} ({shown.length - limit})
          </Button>
        </div>
      )}
    </Shell>
  );
};

(ListPage as PageWithOptions).standalone = true;
export default ListPage;
