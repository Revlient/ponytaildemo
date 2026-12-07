import "server-only";

// Best-effort per-IP limiter (per server instance). Enough to stop a demo link being drained;
// swap for Upstash/Redis or an OTP gate in production.
const hits = new Map<string, number[]>();

export function rateLimit(req: Request, bucket: string, max: number, windowMs = 60 * 60 * 1000) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return false;
  recent.push(now);
  hits.set(key, recent);
  return true;
}

// Optional: set DEMO_ACCESS_CODE in Vercel to require a code before any AI call.
export function checkAccess(req: Request) {
  const code = process.env.DEMO_ACCESS_CODE;
  if (!code) return true;
  return req.headers.get("x-demo-code") === code;
}

const MAX_BYTES = 4 * 1024 * 1024;

export function parseDataUrl(dataUrl: unknown) {
  if (typeof dataUrl !== "string") return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length === 0 || bytes.length > MAX_BYTES) return null;
  return { mediaType: m[1], bytes };
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export function errorMessage(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.slice(0, 300);
}
