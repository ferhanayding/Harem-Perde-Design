import type { NextApiRequest } from "next";
import { fileInfo, finishFile, isSpreadsheet, readChunk, XLSX_TYPE, writeChunk } from "@/server/files";
import { bad, notFound, route } from "@/server/http";
import { UPLOAD_CHUNK_BYTES } from "@/lib/upload";

export const config = {
  api: { bodyParser: false, responseLimit: false },
  supportsResponseStreaming: true,
  maxDuration: 60,
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function fileId(req: NextApiRequest): string {
  const id = req.query.id;
  if (typeof id !== "string" || !UUID.test(id)) throw notFound();
  return id;
}

async function rawBody(req: NextApiRequest): Promise<Buffer> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > UPLOAD_CHUNK_BYTES) throw bad("upload");
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** Price list files show factory prices, so every method here is admin only. */
export default route({
  GET: {
    role: "admin",
    run: async ({ req, res }) => {
      const id = fileId(req);
      const file = await fileInfo(id);
      const sheet = isSpreadsheet(file.name);
      res.setHeader("Content-Type", sheet ? XLSX_TYPE : "application/pdf");
      res.setHeader("Content-Length", file.size);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", `${sheet ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(file.name)}`);
      for (let i = 0; i < file.chunks; i++) res.write(await readChunk(id, i));
      res.end();
    },
  },
  PUT: {
    role: "admin",
    run: async ({ req }) => writeChunk(fileId(req), Number(req.query.part), await rawBody(req)),
  },
  POST: { role: "admin", run: async ({ req }) => ({ pages: await finishFile(fileId(req)) }) },
});
