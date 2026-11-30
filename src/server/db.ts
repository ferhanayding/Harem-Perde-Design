import pg from "pg";

/**
 * Postgres access. With DATABASE_URL set it talks to that database (Neon, Supabase, ...).
 * Without it, development falls back to an embedded Postgres in `.data/pglite`, so the
 * dashboard can be run and tested without an account anywhere.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>;
export type Query = <T extends AnyRow = AnyRow>(text: string, params?: unknown[]) => Promise<T[]>;
export type Db = { query: Query; tx: <T>(fn: (query: Query) => Promise<T>) => Promise<T>; close: () => Promise<void> };

const NUMERIC_OID = 1700;

const SCHEMA = `
SELECT pg_advisory_xact_lock(724011);

CREATE TABLE IF NOT EXISTS users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username      text NOT NULL UNIQUE,
  name          text NOT NULL,
  role          text NOT NULL CHECK (role IN ('admin', 'worker')),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id         text PRIMARY KEY,
  user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS login_attempts (
  key      text PRIMARY KEY,
  tries    integer NOT NULL,
  reset_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key   text PRIMARY KEY,
  value jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS suppliers (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS files (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  size       integer NOT NULL,
  pages      integer,
  ready      boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS file_chunks (
  file_id text NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  idx     integer NOT NULL,
  data    bytea NOT NULL,
  PRIMARY KEY (file_id, idx)
);

CREATE TABLE IF NOT EXISTS price_lists (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  supplier_id integer NOT NULL REFERENCES suppliers(id),
  title       text NOT NULL,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  file_id     text REFERENCES files(id),
  reading     jsonb,
  dated       text,
  sort        integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  list_id    integer NOT NULL REFERENCES price_lists(id) ON DELETE CASCADE,
  page       integer,
  sort       integer NOT NULL DEFAULT 0,
  code       text NOT NULL DEFAULT '',
  name       text NOT NULL DEFAULT '',
  kind       text NOT NULL DEFAULT '',
  composition text NOT NULL DEFAULT '',
  features   text NOT NULL DEFAULT '',
  width_cm   numeric,
  roll_m     numeric,
  currency   text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'EUR', 'TRY')),
  unit       text NOT NULL DEFAULT 'm' CHECK (unit IN ('m', 'm2', 'pcs')),
  price      numeric,
  roll_price numeric,
  roll_basis text NOT NULL DEFAULT 'm' CHECK (roll_basis IN ('m', 'roll')),
  note       text NOT NULL DEFAULT '',
  extra      jsonb NOT NULL DEFAULT '{}',
  unsure     boolean NOT NULL DEFAULT false
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS extra jsonb NOT NULL DEFAULT '{}';
ALTER TABLE price_lists ADD COLUMN IF NOT EXISTS reading jsonb;
ALTER TABLE price_lists DROP COLUMN IF EXISTS pages_done;

CREATE TABLE IF NOT EXISTS price_changes (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  supplier_id integer REFERENCES suppliers(id) ON DELETE CASCADE,
  percent     numeric NOT NULL,
  created_by  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_list_idx ON products(list_id);
CREATE INDEX IF NOT EXISTS price_lists_supplier_idx ON price_lists(supplier_id, status);
`;

async function openPostgres(connectionString: string): Promise<Db> {
  pg.types.setTypeParser(NUMERIC_OID, Number);
  const pool = new pg.Pool({ connectionString, max: 4, idleTimeoutMillis: 10_000 });
  // A dropped idle connection must not take the whole process down.
  pool.on("error", (error) => console.error("[db]", error.message));
  await pool.query(SCHEMA);
  return {
    query: async (text, params) => (await pool.query(text, params)).rows,
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(async (text, params) => (await client.query(text, params)).rows);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

async function openEmbedded(): Promise<Db> {
  const { PGlite } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "@electric-sql/pglite");
  const { mkdirSync } = await import("node:fs");
  const dir = process.env.DASHBOARD_LOCAL_DIR ?? ".data/pglite";
  mkdirSync(dir, { recursive: true });
  const lite = await PGlite.create(dir, { parsers: { [NUMERIC_OID]: Number } });
  await lite.exec(SCHEMA);
  return {
    query: async (text, params) => (await lite.query(text, params)).rows as never,
    tx: (fn) =>
      lite.transaction((t) => fn(async (text, params) => (await t.query(text, params)).rows as never)) as never,
    close: () => lite.close(),
  };
}

function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return openPostgres(url);
  if (process.env.NODE_ENV === "production" && process.env.DASHBOARD_LOCAL_DB !== "1") {
    throw new Error("DATABASE_URL is not set");
  }
  return openEmbedded();
}

// Kept on globalThis so hot reloads reuse the same connection (the embedded database allows only one).
const holder = globalThis as typeof globalThis & { __dashboardDb?: Promise<Db> };

export function db(): Promise<Db> {
  if (!holder.__dashboardDb) {
    holder.__dashboardDb = Promise.resolve()
      .then(open)
      .catch((error) => {
        holder.__dashboardDb = undefined; // let the next request retry
        throw error;
      });
  }
  return holder.__dashboardDb;
}

export const query: Query = async (text, params) => (await db()).query(text, params);
export const tx = async <T>(fn: (query: Query) => Promise<T>): Promise<T> => (await db()).tx(fn);
