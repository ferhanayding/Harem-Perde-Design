import type { InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorCode, uploadFile } from "@/dashboard/api";
import { useDash, type ErrorCode } from "@/dashboard/i18n";
import Shell from "@/dashboard/Shell";
import StatusTag from "@/dashboard/StatusTag";
import { Button, ConfirmDelete, ErrorText, Field, Input, linkButton, PageTitle } from "@/dashboard/ui";
import { MAX_PDF_BYTES } from "@/lib/upload";
import { guarded } from "@/server/auth";
import { loadLists, loadSuppliers, type ListSummary, type Supplier } from "@/server/catalog";
import type { PageWithOptions } from "../../_app";

export const getServerSideProps = guarded("admin", async () => ({
  props: { lists: await loadLists(), suppliers: await loadSuppliers() },
}));

/** Returns true when it worked, so forms know whether to close. */
type Run = (work: () => Promise<unknown>) => Promise<boolean>;

const Companies = ({ user, lists, suppliers }: InferGetServerSidePropsType<typeof getServerSideProps>) => {
  const { t } = useDash();
  const router = useRouter();
  const [error, setError] = useState<ErrorCode | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  /** A company that was just added: its "add list" form is open and in view. */
  const [added, setAdded] = useState<number | null>(null);

  const run: Run = async (work) => {
    setError(null);
    try {
      await work();
      await router.replace(router.asPath, undefined, { scroll: false });
      return true;
    } catch (e) {
      setError(errorCode(e));
      return false;
    }
  };

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    await run(async () => {
      const { id } = await api<{ id: number }>("POST", "suppliers", { name });
      setAdded(id);
      setName("");
    });
    setBusy(false);
  };

  return (
    <Shell user={user} title={t.lists.title}>
      <div className="max-w-5xl">
        <PageTitle text={t.lists.text}>{t.lists.title}</PageTitle>

        <form onSubmit={add} className="mt-6 flex flex-wrap items-end gap-3 border border-sand bg-linen p-4 sm:p-5">
          <div className="min-w-52 flex-1">
            <Field label={t.lists.newSupplier}>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.lists.supplierName}
                maxLength={80}
                required
              />
            </Field>
          </div>
          <Button type="submit" disabled={busy}>
            {t.lists.addSupplier}
          </Button>
        </form>

        <div className="mt-4">
          <ErrorText code={error} />
        </div>
        {!suppliers.length && <p className="mt-6 text-lg">{t.lists.empty}</p>}
        <div className="mt-6 space-y-6">
          {suppliers.map((supplier) => (
            <Company
              key={supplier.id}
              supplier={supplier}
              lists={lists.filter((l) => l.supplierId === supplier.id)}
              fresh={added === supplier.id}
              run={run}
            />
          ))}
        </div>
      </div>
    </Shell>
  );
};

type CompanyProps = { supplier: Supplier; lists: ListSummary[]; fresh: boolean; run: Run };

function Company({ supplier, lists, fresh, run }: CompanyProps) {
  const { t } = useDash();
  const [open, setOpen] = useState<"add" | "rename" | "remove" | null>(fresh ? "add" : null);
  const [name, setName] = useState(supplier.name);
  const section = useRef<HTMLElement>(null);
  const products = lists.reduce((sum, l) => sum + l.products, 0);
  const files = lists.filter((l) => l.fileId).length;

  useEffect(() => {
    if (fresh) section.current?.scrollIntoView({ block: "center" });
  }, [fresh]);

  const toggle = (what: typeof open) => setOpen((now) => (now === what ? null : what));

  return (
    <section ref={section} className="border border-sand bg-white">
      <div className="border-b border-sand bg-linen px-4 py-3 sm:px-5">
        {open === "rename" ? (
          <form
            className="flex flex-wrap items-center gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run(() => api("PATCH", `suppliers/${supplier.id}`, { name }))) setOpen(null);
            }}
          >
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label={t.lists.supplierName}
              maxLength={80}
              autoFocus
              required
              className="!w-72 text-lg"
            />
            <Button type="submit">{t.prices.save}</Button>
            <Button tone="line" onClick={() => setOpen(null)}>
              {t.prices.cancel}
            </Button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className="font-serif text-3xl leading-tight">{supplier.name}</h2>
              <p className="text-base tabular-nums text-muted">
                {lists.length} {t.lists.lists} · {products} {t.lists.products}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button aria-expanded={open === "add"} onClick={() => toggle("add")}>
                + {t.lists.add}
              </Button>
              <Button
                tone="line"
                onClick={() => {
                  setName(supplier.name);
                  setOpen("rename");
                }}
              >
                {t.lists.rename}
              </Button>
              <Button tone="danger" aria-expanded={open === "remove"} onClick={() => toggle("remove")}>
                {t.lists.remove}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 sm:px-5">
        {open === "remove" && (
          <ConfirmDelete
            title={`${supplier.name}: ${t.lists.removeSupplier}`}
            label={t.lists.confirmSupplier}
            onCancel={() => setOpen(null)}
            onConfirm={() => run(() => api("DELETE", `suppliers/${supplier.id}`))}
          >
            {lists.length} {t.lists.lists}, {products} {t.lists.products}, {files} {t.lists.files}. {t.lists.noUndo}
          </ConfirmDelete>
        )}
        {open === "add" && <NewList supplierId={supplier.id} onCancel={() => setOpen(null)} />}

        <ul className="divide-y divide-sand">
          {lists.map((list) => (
            <ListRow key={list.id} list={list} run={run} />
          ))}
          {!lists.length && open !== "add" && <li className="py-4 text-base text-muted">{t.lists.noLists}</li>}
        </ul>
      </div>
    </section>
  );
}

function ListRow({ list, run }: { list: ListSummary; run: Run }) {
  const { t } = useDash();
  const [removing, setRemoving] = useState(false);
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-48 flex-1">
          <p className="text-lg font-medium leading-snug">{list.title}</p>
          <p className="text-base tabular-nums text-muted">
            {list.products} {t.lists.products} · {(list.dated ?? list.createdAt).split("-").reverse().join(".")}
          </p>
        </div>
        <StatusTag status={list.status} />
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/lists/${list.id}`} className={linkButton}>
            {t.lists.openList}
          </Link>
          {list.fileId && (
            <a href={`/api/dashboard/files/${list.fileId}`} target="_blank" rel="noopener noreferrer" className={linkButton}>
              {t.lists.openFile}
            </a>
          )}
          <Button tone="danger" aria-expanded={removing} onClick={() => setRemoving(!removing)}>
            {t.lists.remove}
          </Button>
        </div>
      </div>
      {removing && (
        <ConfirmDelete
          title={`${list.title}: ${t.lists.removeList}`}
          label={t.lists.confirmList}
          onCancel={() => setRemoving(false)}
          onConfirm={() => run(() => api("DELETE", `lists/${list.id}`))}
        >
          {list.products} {t.lists.products}
          {list.fileId && `, 1 ${t.lists.files}`}. {list.status === "active" && `${t.lists.onSale} `}
          {t.lists.noUndo}
        </ConfirmDelete>
      )}
    </li>
  );
}

function NewList({ supplierId, onCancel }: { supplierId: number; onCancel: () => void }) {
  const { t } = useDash();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const busy = progress !== null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (file && file.size > MAX_PDF_BYTES) return setError("fileSize");
    setProgress(0);
    let listId: number | null = null;
    try {
      const list = await api<{ id: number; fileId: string | null }>("POST", "lists", {
        supplierId,
        title,
        file: file && { name: file.name, size: file.size },
      });
      listId = list.id;
      if (file && list.fileId) await uploadFile(list.fileId, file, setProgress);
      await router.push(`/dashboard/lists/${list.id}${file ? "?read=1" : ""}`);
    } catch (e) {
      // Do not leave a draft behind whose file never arrived.
      if (listId !== null) await api("DELETE", `lists/${listId}`).catch(() => {});
      setError(errorCode(e));
      setProgress(null);
    }
  };

  return (
    <form onSubmit={submit} className="my-4 space-y-5 border border-sand bg-linen p-4 sm:p-5">
      <Field label={t.lists.file} hint={t.lists.noFile}>
        <input
          type="file"
          accept="application/pdf,.pdf,.xlsx"
          onChange={(e) => {
            const picked = e.target.files?.[0] ?? null;
            setFile(picked);
            if (picked && !title) setTitle(picked.name.replace(/\.(pdf|xlsx)$/i, "").slice(0, 120));
          }}
          className="block w-full text-base file:mr-4 file:h-12 file:border file:border-solid file:border-muted/50 file:bg-white file:px-5 file:text-base file:font-medium file:text-ink hover:file:border-ink"
        />
      </Field>
      <Field label={t.lists.name}>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t.lists.namePlaceholder}
          maxLength={120}
          required
        />
      </Field>
      <ErrorText code={error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={busy} className="tabular-nums">
          {busy ? `${t.lists.uploading} ${t.percent(String(Math.round((progress ?? 0) * 100)))}` : t.lists.create}
        </Button>
        <Button tone="line" disabled={busy} onClick={onCancel}>
          {t.prices.cancel}
        </Button>
      </div>
    </form>
  );
}

(Companies as PageWithOptions).standalone = true;
export default Companies;
