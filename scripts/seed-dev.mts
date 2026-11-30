/**
 * Empties the embedded development database and adds the test accounts in dev-users.json, plus a few
 * made-up factories (skip those with --accounts, e.g. before `yarn import:lists`).
 * Never touches a real database: it refuses to run when DATABASE_URL is set.
 *
 *   yarn seed:dev [--accounts]      (with `yarn dev` stopped)
 */
import { existsSync, readFileSync } from "node:fs";
import { db } from "../src/server/db.ts";
import { hashPassword } from "../src/server/password.ts";
import { insertProducts, type ProductInput } from "../src/server/products.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (process.env.DATABASE_URL) {
  console.error("DATABASE_URL is set; this script only fills the embedded development database.");
  process.exit(1);
}

type DevUser = { username: string; name: string; role: string; password: string };
const users: DevUser[] = JSON.parse(readFileSync(new URL("./dev-users.json", import.meta.url), "utf8"));

const { query, close } = await db();
await query(
  "TRUNCATE users, sessions, login_attempts, settings, suppliers, files, price_lists, products RESTART IDENTITY CASCADE"
);

for (const user of users) {
  await query("INSERT INTO users (username, name, role, password_hash) VALUES ($1, $2, $3, $4)", [
    user.username,
    user.name,
    user.role,
    await hashPassword(user.password),
  ]);
}

const row = (code: string, name: string, more: Partial<ProductInput>): ProductInput => ({
  page: 1, code, name, kind: "", composition: "", features: "", widthCm: null, rollM: null, currency: "USD",
  unit: "m", price: null, rollPrice: null, rollBasis: "m", note: "", extra: {}, unsure: false, ...more,
});

const lists: [supplier: string, title: string, rows: ProductInput[]][] = [
  [
    "Örnek Fabrika A",
    "Tül 2026",
    [
      row("T-101", "Lale Tül", { kind: "tulle", composition: "%100 Polyester", widthCm: 300, price: 2.4, extra: { Martindale: "30.000", "Vadeli fiyat": "3" } }),
      row("T-102", "Nərgiz Tül", { kind: "tulle", features: "Kurşunlu", widthCm: 320, price: 3.85, note: "Sabit fiyat" }),
      row("T-103", "İpək Tül", { kind: "tulle", widthCm: 280, rollM: 40, rollPrice: 96, rollBasis: "roll" }),
      row("T-104", "Şəfəq Tül", { kind: "tulle", widthCm: 300, rollPrice: 130, rollBasis: "roll" }),
    ],
  ],
  [
    "Örnek Fabrika B",
    "Fon 2026",
    [
      row("F-20", "Bakı Fon", { kind: "curtain", features: "Blackout", widthCm: 280, price: 6.5, rollPrice: 5.9 }),
      row("F-21", "Xəzər Fon", { kind: "curtain", features: "Dimout", widthCm: 290, rollPrice: 4.75 }),
      row("F-22", "Qala Kadife", { kind: "both", widthCm: 140, price: 300, currency: "TRY" }),
      row("F-23", "Göy Şönil", { kind: "curtain" }),
    ],
  ],
  [
    "Örnek Fabrika C",
    "Stor ve aksesuar 2026",
    [
      row("S-1", "Stor Kumaş Düz", { widthCm: 200, unit: "m2", price: 7 }),
      row("S-2", "Zebra Stor", { unit: "m2", price: 9.4 }),
      row("A-9", "Suni Deri", { kind: "leather", price: 12, currency: "EUR" }),
    ],
  ],
];

if (!process.argv.includes("--accounts")) {
  for (const [supplier, title, rows] of lists) {
    const [{ id: supplierId }] = await query("INSERT INTO suppliers (name) VALUES ($1) RETURNING id", [supplier]);
    const [{ id: listId }] = await query(
      "INSERT INTO price_lists (supplier_id, title, status) VALUES ($1, $2, 'active') RETURNING id",
      [supplierId, title]
    );
    await insertProducts(query, listId, rows);
  }
}

await close();
console.log(`${users.length} test accounts${process.argv.includes("--accounts") ? "" : " and sample lists"} ready.`);
