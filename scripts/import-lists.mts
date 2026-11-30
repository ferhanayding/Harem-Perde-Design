/**
 * Puts prepared price lists on sale, together with their original files.
 *
 *   yarn import:lists [folder] [--yes]
 *
 * The folder (default .data/import, never committed because it holds factory prices) contains lists.json
 * and the PDF / Excel files it names. A list with the same factory and title replaces the one on sale,
 * which moves to the archive. With DATABASE_URL set nothing is written until --yes is given.
 */
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { UPLOAD_CHUNK_BYTES } from "../src/lib/upload.ts";
import { db } from "../src/server/db.ts";
import { insertProducts, type ProductInput } from "../src/server/products.ts";
import { pdfPageCount } from "../src/server/reader/pdf.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

type List = { supplier: string; title: string; dated: string | null; file: string | null; rows: ProductInput[] };

const args = process.argv.slice(2);
const folder = args.find((a) => !a.startsWith("--")) ?? ".data/import";
const lists: List[] = JSON.parse(readFileSync(join(folder, "lists.json"), "utf8"));
const total = lists.reduce((sum, list) => sum + list.rows.length, 0);

const url = process.env.DATABASE_URL;
console.log(`${lists.length} lists, ${total} products -> ${url ? new URL(url).host : "embedded development database"}`);
if (url && !args.includes("--yes")) {
  console.log("Nothing written. Run again with --yes to import into this database.");
  process.exit(0);
}

const { tx, close } = await db();
const orderOf = new Map<string, number>();

for (const list of lists) {
  const order = orderOf.get(list.supplier) ?? 0;
  orderOf.set(list.supplier, order + 1);
  const data = list.file ? readFileSync(join(folder, list.file)) : null;
  const pages = !data ? null : /\.pdf$/i.test(list.file!) ? await pdfPageCount(data) : 1;

  await tx(async (run) => {
    const [supplier] = await run<{ id: number }>(
      "INSERT INTO suppliers (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id",
      [list.supplier]
    );
    await run("UPDATE price_lists SET status = 'archived' WHERE supplier_id = $1 AND title = $2 AND status = 'active'", [
      supplier.id,
      list.title,
    ]);
    let fileId: string | null = null;
    if (data) {
      fileId = randomUUID();
      await run("INSERT INTO files (id, name, size, pages, ready) VALUES ($1, $2, $3, $4, true)", [
        fileId,
        list.file,
        data.length,
        pages,
      ]);
      for (let i = 0; i * UPLOAD_CHUNK_BYTES < data.length; i++)
        await run("INSERT INTO file_chunks (file_id, idx, data) VALUES ($1, $2, $3)", [
          fileId,
          i,
          data.subarray(i * UPLOAD_CHUNK_BYTES, (i + 1) * UPLOAD_CHUNK_BYTES),
        ]);
    }
    const [{ id }] = await run<{ id: number }>(
      `INSERT INTO price_lists (supplier_id, title, status, file_id, dated, sort)
       VALUES ($1, $2, 'active', $3, $4, $5) RETURNING id`,
      [supplier.id, list.title, fileId, list.dated, order]
    );
    await insertProducts(run, id, list.rows);
  });
  console.log(`  ${list.supplier} · ${list.title}: ${list.rows.length}`);
}

await close();
