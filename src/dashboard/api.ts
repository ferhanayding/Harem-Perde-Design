import type { ErrorCode } from "./i18n";
import { UPLOAD_CHUNK_BYTES } from "@/lib/upload";

export class ApiError extends Error {
  code: ErrorCode;
  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
  }
}

export const errorCode = (error: unknown): ErrorCode => (error instanceof ApiError ? error.code : "server");

async function send<T>(method: string, path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/dashboard/${path}`, { method, ...init });
  } catch {
    throw new ApiError("network");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // An expired session on any page goes back to the login form.
    if (response.status === 401 && data?.error === "signedOut") window.location.assign("/dashboard/login");
    throw new ApiError(data?.error ?? "server");
  }
  return data as T;
}

export const api = <T = unknown>(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown) =>
  send<T>(method, path, {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });

export async function uploadFile(fileId: string, file: File, onProgress: (ratio: number) => void) {
  const parts = Math.ceil(file.size / UPLOAD_CHUNK_BYTES);
  for (let part = 0; part < parts; part++) {
    const body = file.slice(part * UPLOAD_CHUNK_BYTES, (part + 1) * UPLOAD_CHUNK_BYTES);
    await send("PUT", `files/${fileId}?part=${part}`, { headers: { "Content-Type": "application/octet-stream" }, body });
    onProgress((part + 1) / parts);
  }
  return send<{ pages: number }>("POST", `files/${fileId}`, {});
}
