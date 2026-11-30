import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";
import { currentUser, type Role, type User } from "./auth.ts";

/** An error the dashboard can show; `code` is a key of `errors` in src/dashboard/i18n.ts. */
export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export const bad = (code = "invalid") => new HttpError(400, code);
export const notFound = () => new HttpError(404, "notFound");

type Ctx = { req: NextApiRequest; res: NextApiResponse; user: User };
type Endpoint = { role: Role | "any"; run: (ctx: Ctx) => Promise<unknown> };
type PublicEndpoint = { role: "public"; run: (ctx: Omit<Ctx, "user">) => Promise<unknown> };
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

function sameOrigin(req: NextApiRequest): boolean {
  const site = req.headers["sec-fetch-site"];
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers["x-forwarded-host"] ?? req.headers.host);
  } catch {
    return false;
  }
}

export function route(methods: Partial<Record<Method, Endpoint | PublicEndpoint>>): NextApiHandler {
  return async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    try {
      const endpoint = methods[req.method as Method];
      if (!endpoint) throw new HttpError(405, "invalid");
      if (req.method !== "GET" && !sameOrigin(req)) throw new HttpError(403, "forbidden");

      let result: unknown;
      if (endpoint.role === "public") {
        result = await endpoint.run({ req, res });
      } else {
        const user = await currentUser(req);
        if (!user) throw new HttpError(401, "signedOut");
        if (endpoint.role === "admin" && user.role !== "admin") throw new HttpError(403, "forbidden");
        result = await endpoint.run({ req, res, user });
      }
      if (!res.writableEnded && !res.headersSent) res.status(200).json(result ?? { ok: true });
    } catch (error) {
      const known = error instanceof HttpError;
      if (!known) console.error(`[dashboard] ${req.method} ${req.url}`, error);
      if (res.headersSent) {
        res.destroy(); // a half-sent file must not look complete
        return;
      }
      res.status(known ? error.status : 500).json({ error: known ? error.code : "server" });
    }
  };
}

/* Input readers: everything from the browser goes through one of these. */

export function idParam(value: unknown): number {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 2_147_483_647) throw notFound();
  return n;
}

export function text(value: unknown, max: number, required = true): string {
  if (typeof value !== "string") throw bad();
  const trimmed = value.trim().slice(0, max);
  if (required && !trimmed) throw bad("required");
  return trimmed;
}

export function amount(value: unknown, { min = 0, max = 10_000_000 } = {}): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw bad("number");
  return value;
}

export const amountOrNull = (value: unknown) => (value === null ? null : amount(value));

export function oneOf<T extends string>(value: unknown, options: readonly T[]): T {
  if (!options.includes(value as T)) throw bad();
  return value as T;
}

export function body(req: NextApiRequest): Record<string, unknown> {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) throw bad();
  return req.body as Record<string, unknown>;
}

export function clientIp(req: NextApiRequest): string {
  const forwarded = req.headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0].trim();
  return first || req.socket.remoteAddress || "unknown";
}
