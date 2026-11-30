import { CURRENCIES, type Basis, type Currency, type PriceChange, type Rates } from "@/lib/pricing";
import { query } from "./db.ts";

export const DEFAULT_MULTIPLIER = 2.5;
/** Only used if the central bank has never been reachable. The manat has been held at 1.70 to the dollar since 2017. */
const FALLBACK: Rates = { USD: 1.7, EUR: 1.85, TRY: 0.034 };
const REFRESH_MS = 3 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;

export type Pricing = {
  multiplier: number;
  basis: Basis;
  rates: Rates;
  /** Rates typed by an admin; the others follow the central bank. */
  manual: Currency[];
  /** Date of the central bank rates (dd.mm.yyyy); null when it has never been reached. */
  date: string | null;
  /** Raises and discounts in force. */
  changes: PriceChange[];
};

type BankRates = { rates: Rates; date: string; checkedAt: number };
type Stored = {
  multiplier?: number;
  basis?: Basis;
  manualRates?: Partial<Rates>;
  bank?: BankRates;
};

async function read(): Promise<Stored> {
  const rows = await query<{ key: string; value: unknown }>("SELECT key, value FROM settings");
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Stored;
}

export async function saveSetting<K extends keyof Stored>(key: K, value: Stored[K]) {
  await query(
    "INSERT INTO settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
    [key, JSON.stringify(value)]
  );
}

/** `null` hands a currency back to the central bank. */
export async function saveRates(changes: Partial<Record<Currency, number | null>>) {
  const manual: Partial<Rates> = { ...(await read()).manualRates };
  for (const currency of CURRENCIES) {
    const value = changes[currency];
    if (value === null) delete manual[currency];
    else if (value !== undefined) manual[currency] = value;
  }
  await saveSetting("manualRates", manual);
}

async function fetchBank(): Promise<Omit<BankRates, "checkedAt"> | null> {
  const today = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Baku" }).format(new Date()).replaceAll("/", ".");
  try {
    const response = await fetch(`https://www.cbar.az/currencies/${today}.xml`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const xml = await response.text();
    const rate = (code: Currency) => {
      const block = new RegExp(`<Valute Code="${code}">([\\s\\S]*?)</Valute>`).exec(xml)?.[1] ?? "";
      const nominal = Number(/<Nominal>\s*([\d.]+)/.exec(block)?.[1] ?? "1");
      return Number(/<Value>\s*([\d.]+)/.exec(block)?.[1]) / nominal;
    };
    const rates = { USD: rate("USD"), EUR: rate("EUR"), TRY: rate("TRY") };
    const date = /<ValCurs[^>]*Date="([\d.]+)"/.exec(xml)?.[1] ?? today;
    return Object.values(rates).every((v) => Number.isFinite(v) && v > 0) ? { rates, date } : null;
  } catch {
    return null;
  }
}

async function bankRates(stored: BankRates | undefined): Promise<{ rates: Rates; date: string | null }> {
  if (stored && Date.now() - stored.checkedAt < REFRESH_MS) return stored;
  const fresh = await fetchBank();
  if (fresh) {
    await saveSetting("bank", { ...fresh, checkedAt: Date.now() });
    return fresh;
  }
  if (!stored) return { rates: FALLBACK, date: null };
  // Keep the last known rates and try the bank again in ten minutes.
  await saveSetting("bank", { ...stored, checkedAt: Date.now() - REFRESH_MS + RETRY_MS });
  return stored;
}

export async function loadPricing(): Promise<Pricing> {
  const [stored, changes] = await Promise.all([
    read(),
    query<PriceChange>('SELECT supplier_id AS "supplierId", percent FROM price_changes'),
  ]);
  const bank = await bankRates(stored.bank);
  const manual = stored.manualRates ?? {};
  return {
    multiplier: stored.multiplier ?? DEFAULT_MULTIPLIER,
    basis: stored.basis ?? "cut",
    rates: { ...bank.rates, ...manual },
    manual: CURRENCIES.filter((c) => manual[c] !== undefined),
    date: bank.date,
    changes,
  };
}
