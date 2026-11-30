import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { GetServerSidePropsContext, GetServerSidePropsResult } from "next";
import { query } from "./db.ts";
import { hashPassword, verifyPassword } from "./password.ts";

export type Role = "admin" | "worker";
export type User = { id: number; username: string; name: string; role: Role };
type Req = IncomingMessage & { cookies: Partial<Record<string, string>> };

const COOKIE = "hp_session";
/** People sign in once per device: each month of use starts the year over (browsers allow at most 400 days). */
const DAYS = 365;
const RENEW_AFTER_DAYS = 30;
const WINDOW = "15 minutes";
const MAX_PER_USER = 8;
const MAX_PER_IP = 30;

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

function setCookie(res: ServerResponse, value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === "production" && process.env.DASHBOARD_LOCAL_DB !== "1" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}

/** With `res`, a session that has not been renewed for a while is renewed. */
export async function currentUser(req: Req, res?: ServerResponse): Promise<User | null> {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  const [row] = await query<User & { old: boolean }>(
    `SELECT u.id, u.username, u.name, u.role, s.expires_at < now() + interval '${DAYS - RENEW_AFTER_DAYS} days' AS old
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = $1 AND s.expires_at > now()`,
    [digest(token)]
  );
  if (!row) return null;
  const { old, ...user } = row;
  if (old && res) {
    await query(`UPDATE sessions SET expires_at = now() + interval '${DAYS} days' WHERE id = $1`, [digest(token)]);
    setCookie(res, token, DAYS * 86_400);
  }
  return user;
}

/** Counts this attempt first, so parallel guesses cannot slip past the limit. */
async function overLimit(key: string, max: number): Promise<boolean> {
  const [row] = await query<{ tries: number }>(
    `INSERT INTO login_attempts (key, tries, reset_at) VALUES ($1, 1, now() + interval '${WINDOW}')
     ON CONFLICT (key) DO UPDATE SET
       tries    = CASE WHEN login_attempts.reset_at < now() THEN 1 ELSE login_attempts.tries + 1 END,
       reset_at = CASE WHEN login_attempts.reset_at < now() THEN now() + interval '${WINDOW}' ELSE login_attempts.reset_at END
     RETURNING tries`,
    [key]
  );
  return row.tries > max;
}

let decoy: Promise<string> | undefined;

export async function login(
  res: ServerResponse,
  username: string,
  password: string,
  ip: string
): Promise<"ok" | "invalid" | "limited"> {
  const name = username.trim().toLowerCase();
  const userKey = `user:${name}:${ip}`;
  if ((await overLimit(`ip:${ip}`, MAX_PER_IP)) || (await overLimit(userKey, MAX_PER_USER))) return "limited";

  const [user] = await query<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE username = $1",
    [name]
  );
  // Unknown users cost the same time as a wrong password, so names cannot be probed.
  const hash = user?.password_hash ?? (await (decoy ??= hashPassword(randomBytes(16).toString("hex"))));
  const matches = await verifyPassword(password, hash);
  if (!user || !matches) return "invalid";

  const token = randomBytes(32).toString("base64url");
  await query("DELETE FROM login_attempts WHERE key = ANY($1) OR reset_at < now()", [[userKey, `ip:${ip}`]]);
  await query("DELETE FROM sessions WHERE expires_at < now()");
  await query(`INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, now() + interval '${DAYS} days')`, [
    digest(token),
    user.id,
  ]);
  setCookie(res, token, DAYS * 86_400);
  return "ok";
}

export async function logout(req: Req, res: ServerResponse) {
  const token = req.cookies[COOKIE];
  if (token) await query("DELETE FROM sessions WHERE id = $1", [digest(token)]);
  setCookie(res, "", 0);
}

export async function checkPassword(userId: number, password: string): Promise<boolean> {
  const [user] = await query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [userId]);
  return !!user && verifyPassword(password, user.password_hash);
}

/** Sets a password and signs that account out everywhere except the session making the change. */
export async function setPassword(userId: number, password: string, keep: Req) {
  await query("UPDATE users SET password_hash = $2 WHERE id = $1", [userId, await hashPassword(password)]);
  const token = keep.cookies[COOKIE];
  await query("DELETE FROM sessions WHERE user_id = $1 AND id <> $2", [userId, token ? digest(token) : ""]);
}

/** getServerSideProps wrapper: signed-out visitors go to the login page, staff never reach admin pages. */
export function guarded<P extends object>(
  role: Role | "any",
  load: (user: User, ctx: GetServerSidePropsContext) => Promise<GetServerSidePropsResult<P>>
) {
  return async (ctx: GetServerSidePropsContext): Promise<GetServerSidePropsResult<P & { user: User }>> => {
    ctx.res.setHeader("Cache-Control", "private, no-store");
    const user = await currentUser(ctx.req, ctx.res);
    if (!user) return { redirect: { destination: "/dashboard/login", permanent: false } };
    if (role === "admin" && user.role !== "admin") return { redirect: { destination: "/dashboard", permanent: false } };
    const result = await load(user, ctx);
    return "props" in result ? { props: { ...(await result.props), user } } : result;
  };
}
