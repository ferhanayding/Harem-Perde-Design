import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import Logo from "@/components/Logo";
import type { User } from "@/server/auth";
import { api } from "./api";
import { DASH_LANGS, useDash } from "./i18n";

/** Root font sizes in px; the whole dashboard is sized in rem. */
const TEXT_SIZES = [18, 21, 24];
const STORAGE_KEY = "dash-text";

// Sets the remembered size before the first paint, so the page does not jump.
const EARLY = `try{var s=${JSON.stringify(TEXT_SIZES)}[localStorage.getItem("${STORAGE_KEY}")];if(s)document.documentElement.style.fontSize=s+"px"}catch(e){}`;

export function DashHead({ title }: { title: string }) {
  return (
    <Head>
      <title>{`${title} — Harem Pərdə`}</title>
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      <meta name="robots" content="noindex, nofollow" />
      {/* The public site keeps its own size; only dashboard pages carry this rule. */}
      <style key="dash-size">{`html{font-size:${TEXT_SIZES[0]}px}`}</style>
      <script key="dash-size-early" dangerouslySetInnerHTML={{ __html: EARLY }} />
    </Head>
  );
}

const TOGGLE = "flex h-12 items-center justify-center font-medium";
const ON = "underline decoration-2 underline-offset-8";
const OFF = "opacity-75 hover:opacity-100";

export function DashLang() {
  const { lang, setLang } = useDash();
  return (
    <div role="group" className="flex items-center">
      {DASH_LANGS.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={code === lang}
          onClick={() => setLang(code)}
          className={`${TOGGLE} min-w-10 text-base ${code === lang ? ON : OFF}`}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

const readSize = () => {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    return TEXT_SIZES[saved] ? saved : 0;
  } catch {
    return 0;
  }
};
const onSizeChange = (listener: () => void) => {
  window.addEventListener(STORAGE_KEY, listener);
  return () => window.removeEventListener(STORAGE_KEY, listener);
};

/** Three sizes of the letter A; the choice is remembered on this device. */
export function TextSize() {
  const { t } = useDash();
  const size = useSyncExternalStore(onSizeChange, readSize, () => 0);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = `${TEXT_SIZES[readSize()]}px`;
    return () => {
      root.style.fontSize = "";
    };
  }, [size]);

  return (
    <div role="group" aria-label={t.nav.textSize} title={t.nav.textSize} className="flex items-center">
      {TEXT_SIZES.map((px, i) => (
        <button
          key={px}
          type="button"
          aria-pressed={i === size}
          aria-label={`${t.nav.textSize} ${i + 1}`}
          onClick={() => {
            try {
              localStorage.setItem(STORAGE_KEY, String(i));
            } catch {}
            window.dispatchEvent(new Event(STORAGE_KEY));
          }}
          className={`${TOGGLE} w-10 ${i === size ? ON : OFF}`}
          style={{ fontSize: `${0.9 + i * 0.3}rem` }}
        >
          A
        </button>
      ))}
    </div>
  );
}

export default function Shell({ user, title, children }: { user: User; title: string; children: ReactNode }) {
  const { t, lang } = useDash();
  const { pathname } = useRouter();
  const links =
    user.role === "admin"
      ? [
          { href: "/dashboard", label: t.nav.prices, active: pathname === "/dashboard" },
          { href: "/dashboard/changes", label: t.nav.changes, active: pathname === "/dashboard/changes" },
          { href: "/dashboard/lists", label: t.nav.lists, active: pathname.startsWith("/dashboard/lists") },
          { href: "/dashboard/settings", label: t.nav.settings, active: pathname === "/dashboard/settings" },
        ]
      : [];

  // Signing out means typing the password again, so a slip of the finger must not do it.
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), 6000);
    return () => clearTimeout(timer);
  }, [leaving]);

  const logout = async () => {
    if (!leaving) return setLeaving(true);
    await api("POST", "logout").catch(() => {});
    window.location.assign("/dashboard/login");
  };

  return (
    <div lang={lang} className="min-h-[100svh] bg-paper text-ink">
      <DashHead title={title} />
      <header className="bg-ink text-linen">
        <div className="mx-auto flex max-w-[2000px] flex-wrap items-center gap-x-6 px-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="flex h-14 items-center" aria-label={t.title}>
            <Logo className="h-4 w-auto" />
          </Link>
          <div className="ml-auto flex flex-wrap items-center gap-x-3">
            <TextSize />
            <DashLang />
            <button
              type="button"
              onClick={logout}
              className="h-11 border border-linen/50 px-4 text-base font-medium hover:border-linen hover:bg-linen hover:text-ink"
            >
              {leaving ? t.lists.sure : t.nav.logout}
            </button>
          </div>
        </div>
        {links.length > 0 && (
          <nav className="border-t border-linen/20">
            <div className="mx-auto grid max-w-[2000px] grid-cols-2 sm:flex sm:px-2 lg:px-4">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={link.active ? "page" : undefined}
                  className={`flex min-h-14 items-center justify-center px-4 text-center text-lg font-medium ${
                    link.active ? "bg-paper text-ink" : "text-linen hover:bg-espresso"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-[2000px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
