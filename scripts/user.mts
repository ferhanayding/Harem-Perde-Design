/**
 * Creates a dashboard account, or resets its password if it already exists.
 *
 *   yarn user <username> <admin|worker> ["Full name"]
 *
 * Uses DATABASE_URL from .env.local (or the embedded development database when it is not set;
 * stop `yarn dev` first in that case, because only one process can open it).
 */
import { existsSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { db } from "../src/server/db.ts";
import { hashPassword, MIN_PASSWORD } from "../src/server/password.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const [rawName, role, fullName] = process.argv.slice(2);
const username = rawName?.trim().toLowerCase();
if (!username || !/^[a-z0-9._-]{2,40}$/.test(username) || (role !== "admin" && role !== "worker")) {
  console.error('Usage: yarn user <username> <admin|worker> ["Full name"]');
  process.exit(1);
}

let muted = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!muted) process.stdout.write(chunk);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output, terminal: true });
const askHidden = (question: string) =>
  new Promise<string>((resolve) => {
    terminal.question(question, (answer) => {
      muted = false;
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });

const password = await askHidden(`Password for ${username} (at least ${MIN_PASSWORD} characters): `);
const repeated = await askHidden("Same password again: ");
terminal.close();
if (password.length < MIN_PASSWORD || password !== repeated) {
  console.error(password !== repeated ? "The passwords do not match." : "The password is too short.");
  process.exit(1);
}

const { query, close } = await db();
await query(
  `INSERT INTO users (username, name, role, password_hash) VALUES ($1, $2, $3, $4)
   ON CONFLICT (username) DO UPDATE SET role = EXCLUDED.role, password_hash = EXCLUDED.password_hash,
     name = CASE WHEN $5 THEN EXCLUDED.name ELSE users.name END`,
  [username, fullName ?? username, role, await hashPassword(password), fullName !== undefined]
);
await query("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = $1)", [username]);
await close();
console.log(`Saved: ${username} (${role})`);
