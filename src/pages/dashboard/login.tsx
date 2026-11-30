import type { GetServerSideProps } from "next";
import { useState, type FormEvent } from "react";
import Logo from "@/components/Logo";
import { api, errorCode } from "@/dashboard/api";
import { useDash, type ErrorCode } from "@/dashboard/i18n";
import { DashHead, DashLang, TextSize } from "@/dashboard/Shell";
import { Button, ErrorText, Field, Input } from "@/dashboard/ui";
import { currentUser } from "@/server/auth";
import type { PageWithOptions } from "../_app";

export const getServerSideProps: GetServerSideProps = async ({ req, res }) => {
  res.setHeader("Cache-Control", "private, no-store");
  if (await currentUser(req)) return { redirect: { destination: "/dashboard", permanent: false } };
  return { props: {} };
};

const Login: PageWithOptions = () => {
  const { t, lang } = useDash();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("POST", "login", { username, password });
      window.location.assign("/dashboard");
    } catch (e) {
      setError(errorCode(e));
      setBusy(false);
    }
  };

  return (
    <main lang={lang} className="flex min-h-[100svh] flex-col bg-ink px-4 text-linen">
      <DashHead title={t.login.title} />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
        <Logo variant="full" className="mx-auto h-12 w-auto" />
        {/* method="post" keeps the password out of the address bar if the form is sent before scripts load. */}
        <form method="post" onSubmit={submit} className="mt-8 space-y-5 bg-paper p-6 text-ink sm:p-8">
          <h1 className="font-serif text-4xl leading-none">{t.title}</h1>
          <Field label={t.login.username}>
            <Input
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              required
              className="!h-14 text-lg"
            />
          </Field>
          <div>
            <Field label={t.login.password}>
              <Input
                name="password"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                autoCapitalize="none"
                spellCheck={false}
                required
                className="!h-14 text-lg"
              />
            </Field>
            <label className="mt-1 flex min-h-12 items-center gap-3 text-base">
              <input
                type="checkbox"
                checked={show}
                onChange={(e) => setShow(e.target.checked)}
                className="h-6 w-6 accent-ink"
              />
              {t.login.show}
            </label>
          </div>
          <ErrorText code={error} />
          <Button type="submit" disabled={busy} className="!min-h-14 w-full text-lg">
            {busy ? t.login.working : t.login.submit}
          </Button>
        </form>
      </div>
      <div className="flex items-center justify-center gap-6 pb-6">
        <TextSize />
        <DashLang />
      </div>
    </main>
  );
};

Login.standalone = true;
export default Login;
