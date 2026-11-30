import { randomUUID } from "node:crypto";
import readXlsxFile from "read-excel-file/node";
import { MAX_PDF_BYTES, UPLOAD_CHUNK_BYTES } from "@/lib/upload";
import { pdfPageCount } from "./reader/pdf.ts";
import { query, type Query } from "./db.ts";
import { bad, notFound } from "./http.ts";

/*
 * Price lists (PDF or Excel) live in the database in 3 MB pieces: one service to run and back up, and no request
 * gets near the 4.5 MB body limit of serverless hosts.
 */

export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const isSpreadsheet = (name: string) => /\.xlsx$/i.test(name);

export async function createFile(run: Query, name: string, size: number): Promise<string> {
  if (!Number.isInteger(size) || size < 1 || size > MAX_PDF_BYTES) throw bad("fileSize");
  const id = randomUUID();
  await run("INSERT INTO files (id, name, size) VALUES ($1, $2, $3)", [id, name, size]);
  return id;
}

export async function writeChunk(id: string, index: number, data: Buffer) {
  const [file] = await query<{ size: number; ready: boolean }>("SELECT size, ready FROM files WHERE id = $1", [id]);
  if (!file) throw notFound();
  const last = Math.ceil(file.size / UPLOAD_CHUNK_BYTES) - 1;
  if (file.ready || !Number.isInteger(index) || index < 0 || index > last) throw bad();
  const expected = index < last ? UPLOAD_CHUNK_BYTES : file.size - last * UPLOAD_CHUNK_BYTES;
  if (data.length !== expected) throw bad("upload");
  await query(
    "INSERT INTO file_chunks (file_id, idx, data) VALUES ($1, $2, $3) ON CONFLICT (file_id, idx) DO UPDATE SET data = EXCLUDED.data",
    [id, index, data]
  );
}

export async function readFile(id: string): Promise<Buffer> {
  const chunks = await query<{ data: Uint8Array }>("SELECT data FROM file_chunks WHERE file_id = $1 ORDER BY idx", [id]);
  return Buffer.concat(chunks.map((c) => Buffer.from(c.data)));
}

/** Checks that everything arrived and can be opened, then counts its pages. */
export async function finishFile(id: string): Promise<number> {
  const [file] = await query<{ name: string; size: number }>("SELECT name, size FROM files WHERE id = $1", [id]);
  if (!file) throw notFound();
  const data = await readFile(id);
  if (data.length !== file.size) throw bad("upload");
  let pages: number;
  try {
    if (isSpreadsheet(file.name)) {
      pages = (await readXlsxFile(data)).length;
    } else {
      if (!data.subarray(0, 1024).includes("%PDF-")) throw bad("fileType");
      pages = await pdfPageCount(data);
    }
  } catch {
    throw bad("fileType");
  }
  if (!pages) throw bad("fileType");
  await query("UPDATE files SET ready = true, pages = $2 WHERE id = $1", [id, pages]);
  return pages;
}

export async function fileInfo(id: string): Promise<{ name: string; size: number; chunks: number }> {
  const [file] = await query<{ name: string; size: number; chunks: number }>(
    `SELECT name, size, (SELECT count(*)::int FROM file_chunks c WHERE c.file_id = f.id) AS chunks
     FROM files f WHERE id = $1 AND ready`,
    [id]
  );
  if (!file) throw notFound();
  return file;
}

export async function readChunk(id: string, index: number): Promise<Buffer> {
  const [chunk] = await query<{ data: Uint8Array }>("SELECT data FROM file_chunks WHERE file_id = $1 AND idx = $2", [
    id,
    index,
  ]);
  if (!chunk) throw notFound();
  return Buffer.from(chunk.data);
}
