import type { InferGetServerSidePropsType } from "next";
import { useRouter } from "next/router";
import { useState, type FormEvent } from "react";
import { api, errorCode } from "@/dashboard/api";
import { useDash, type ErrorCode } from "@/dashboard/i18n";
import Shell from "@/dashboard/Shell";
import { Button, DoneText, ErrorText, Field, Input, NumberInput, PageTitle } from "@/dashboard/ui";
import { CURRENCIES, type Basis, type Currency } from "@/lib/pricing";
import { guarded, type User } from "@/server/auth";
import { query } from "@/server/db";
import { loadPricing, type Pricing } from "@/server/settings";
import type { PageWithOptions } from "../_app";

export const getServerSideProps = guarded("admin", async () => ({
  props: {
    pricing: await loadPricing(),
    users: await query<User>("SELECT id, username, name, role FROM users ORDER BY role, id"),
  },
}));

const Settings = ({ user, users, pricing }: InferGetServerSidePropsType<typeof getServerSideProps>) => {
  const { t } = useDash();
  return (
    <Shell user={user} title={t.nav.settings}>
      <div className="max-w-4xl space-y-12">
        <PageTitle>{t.nav.settings}</PageTitle>
        <RatesSection pricing={pricing} />
        <BasisSection pricing={pricing} />
        <AccountsSection user={user} users={users} />
      </div>
    </Shell>
  );
};

/** Saves one settings change and says so. */
function useSave() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const save = async (patch: Record<string, unknown>) => {
    setBusy(true);
    setDone(false);
    setError(null);
    try {
      await api("PATCH", "settings", patch);
      await router.replace(router.asPath, undefined, { scroll: false });
      setDone(true);
    } catch (e) {
      setError(errorCode(e));
    }
    setBusy(false);
  };
  return { save, busy, done, error };
}

function RatesSection({ pricing }: { pricing: Pricing }) {
  const { t } = useDash();
  const { save, busy, done, error } = useSave();
  const [draft, setDraft] = useState<Partial<Record<Currency, number | null>>>({});
  // Only the rates that were actually changed become manual ones.
  const changes = Object.fromEntries(CURRENCIES.filter((c) => draft[c] && draft[c] !== pricing.rates[c]).map((c) => [c, draft[c]]));

  return (
    <section>
      <h2 className="font-serif text-3xl">{t.settings.rates}</h2>
      <p className="mt-1 text-base text-muted">
        {pricing.date ? `${t.settings.ratesText} ${pricing.date}` : t.settings.ratesFallback}
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {CURRENCIES.map((c) => (
          <Field key={c} label={`1 ${t.settings.currency[c]}`} hint={pricing.manual.includes(c) ? t.settings.manual : t.settings.auto}>
            <span className="flex items-center gap-2 text-xl">
              <NumberInput
                value={draft[c] === undefined ? pricing.rates[c] : draft[c]!}
                onValue={(value) => setDraft({ ...draft, [c]: value })}
                className="!h-14 text-xl font-medium"
              />
              ₼
            </span>
          </Field>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button
          disabled={busy || !Object.keys(changes).length}
          onClick={() => void save({ rates: changes }).then(() => setDraft({}))}
        >
          {t.prices.save}
        </Button>
        {pricing.manual.length > 0 && (
          <Button
            tone="line"
            disabled={busy}
            onClick={() => void save({ rates: Object.fromEntries(pricing.manual.map((c) => [c, null])) }).then(() => setDraft({}))}
          >
            {t.settings.useAuto}
          </Button>
        )}
      </div>
      <div className="mt-3 space-y-2">
        <ErrorText code={error} />
        {done && <DoneText>{t.settings.saved}</DoneText>}
      </div>
    </section>
  );
}

function BasisSection({ pricing }: { pricing: Pricing }) {
  const { t } = useDash();
  const { save, busy, done, error } = useSave();
  const option = (value: Basis, title: string, text: string) => {
    const active = pricing.basis === value;
    return (
      <button
        type="button"
        aria-pressed={active}
        disabled={busy}
        onClick={() => !active && void save({ basis: value })}
        className={`min-h-16 flex-1 basis-60 border-2 px-5 py-3 text-left ${
          active ? "border-ink bg-ink text-linen" : "border-muted/40 bg-white hover:border-ink"
        }`}
      >
        <span className="block text-xl font-medium">
          {active ? "✓ " : ""}
          {title}
        </span>
        <span className={`block text-base ${active ? "text-linen/85" : "text-muted"}`}>{text}</span>
      </button>
    );
  };
  return (
    <section>
      <h2 className="font-serif text-3xl">{t.settings.basis}</h2>
      <p className="mt-1 text-base text-muted">{t.settings.basisText}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {option("cut", t.settings.cut, t.settings.cutText)}
        {option("roll", t.settings.roll, t.settings.rollText)}
      </div>
      <div className="mt-3 space-y-2">
        <ErrorText code={error} />
        {done && <DoneText>{t.settings.saved}</DoneText>}
      </div>
    </section>
  );
}

function AccountsSection({ user, users }: { user: User; users: User[] }) {
  const { t } = useDash();
  const [editing, setEditing] = useState<number | null>(null);
  const [done, setDone] = useState<number | null>(null);

  return (
    <section>
      <h2 className="font-serif text-3xl">{t.account.title}</h2>
      <p className="mt-1 text-base text-muted">{t.account.text}</p>
      <ul className="mt-4 divide-y divide-sand border-y border-sand">
        {users.map((account) => (
          <li key={account.id} className="py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xl font-medium">
                  {account.name}
                  {account.id === user.id && <span className="font-normal text-muted"> ({t.account.you})</span>}
                </p>
                <p className="text-base text-muted">
                  {account.username} · {t.roles[account.role]}
                </p>
              </div>
              {editing !== account.id && (
                <Button
                  tone="line"
                  onClick={() => {
                    setEditing(account.id);
                    setDone(null);
                  }}
                >
                  {t.account.change}
                </Button>
              )}
            </div>
            {done === account.id && (
              <div className="mt-3">
                <DoneText>{t.account.done}</DoneText>
              </div>
            )}
            {editing === account.id && (
              <PasswordForm
                account={account}
                onCancel={() => setEditing(null)}
                onDone={() => {
                  setEditing(null);
                  setDone(account.id);
                }}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PasswordForm({ account, onCancel, onDone }: { account: User; onCancel: () => void; onDone: () => void }) {
  const { t } = useDash();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("POST", "password", { userId: account.id, current, next });
      onDone();
    } catch (e) {
      setError(errorCode(e));
      setBusy(false);
    }
  };

  return (
    <form method="post" onSubmit={submit} className="mt-4 space-y-4 bg-linen p-5">
      <Field label={t.account.current}>
        <Input type={show ? "text" : "password"} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoFocus />
      </Field>
      <Field label={t.account.next}>
        <Input type={show ? "text" : "password"} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} minLength={8} required />
      </Field>
      <label className="flex min-h-12 items-center gap-3 text-base">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="h-6 w-6 accent-ink" />
        {t.login.show}
      </label>
      <ErrorText code={error} />
      <div className="flex gap-3">
        <Button type="submit" disabled={busy}>
          {t.account.save}
        </Button>
        <Button tone="line" onClick={onCancel}>
          {t.prices.cancel}
        </Button>
      </div>
    </form>
  );
}

(Settings as PageWithOptions).standalone = true;
export default Settings;
