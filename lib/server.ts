import "server-only";
import type { Refusal } from "./guard";

// Optional: set ACCESS_CODE (e.g. on previews) to require a code before any AI call.
export function checkAccess(req: Request) {
  const code = process.env.ACCESS_CODE;
  if (!code) return true;
  return req.headers.get("x-access-code") === code;
}

const MAX_BYTES = 4 * 1024 * 1024;

// Photos arrive as data URLs, are decoded in memory and never written anywhere.
export function parseDataUrl(dataUrl: unknown) {
  if (typeof dataUrl !== "string") return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length === 0 || bytes.length > MAX_BYTES) return null;
  return { mediaType: m[1], bytes: new Uint8Array(bytes) };
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export const refuse = (r: Refusal) => json({ error: r.error, code: r.code }, r.status);

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function errorMessage(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.slice(0, 300);
}
