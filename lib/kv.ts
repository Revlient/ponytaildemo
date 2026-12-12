import "server-only";

// Tiny Redis client for Upstash / Vercel KV over the REST API (no SDK needed).
// Reads KV_REST_API_URL + KV_REST_API_TOKEN (Vercel's Upstash integration) or
// UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN.
//
// Without credentials: an in-memory store for local dev and previews. In production
// (VERCEL_ENV=production) `kvReady()` is false so AI routes refuse to run: a spend cap that
// resets per serverless instance is not a cap.

type Cmd = (string | number)[];

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";

export const kvConfigured = () => !!URL_ && !!TOKEN;
export const kvReady = () => kvConfigured() || process.env.VERCEL_ENV !== "production";

export async function pipeline(cmds: Cmd[]): Promise<unknown[]> {
  if (!kvConfigured()) return cmds.map(memory);
  const res = await fetch(`${URL_.replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(cmds),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`KV ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  return out.map((r) => {
    if (r.error) throw new Error(`KV: ${r.error}`);
    return r.result;
  });
}

export async function cmd(c: Cmd) {
  return (await pipeline([c]))[0];
}

// ── In-memory fallback (dev/preview only). Supports the handful of commands we use. ──
const mem = new Map<string, { v: string; exp: number }>();

function live(key: string) {
  const e = mem.get(key);
  if (!e) return undefined;
  if (e.exp && e.exp < Date.now()) {
    mem.delete(key);
    return undefined;
  }
  return e;
}

function memory(c: Cmd): unknown {
  const [op, key, ...rest] = c.map(String);
  const name = op.toUpperCase();
  const e = live(key);
  switch (name) {
    case "GET":
      return e?.v ?? null;
    case "SET": {
      const exIdx = rest.findIndex((x) => x.toUpperCase() === "EX");
      const nx = rest.some((x) => x.toUpperCase() === "NX");
      if (nx && e) return null;
      mem.set(key, { v: rest[0], exp: exIdx >= 0 ? Date.now() + Number(rest[exIdx + 1]) * 1000 : e?.exp ?? 0 });
      return "OK";
    }
    case "INCRBY":
    case "INCR": {
      const n = Number(e?.v ?? 0) + (name === "INCR" ? 1 : Number(rest[0]));
      mem.set(key, { v: String(n), exp: e?.exp ?? 0 });
      return n;
    }
    case "DECRBY": {
      const n = Number(e?.v ?? 0) - Number(rest[0]);
      mem.set(key, { v: String(n), exp: e?.exp ?? 0 });
      return n;
    }
    case "EXPIRE":
      if (e && !(rest[1]?.toUpperCase() === "NX" && e.exp)) e.exp = Date.now() + Number(rest[0]) * 1000;
      return e ? 1 : 0;
    case "DEL":
      return mem.delete(key) ? 1 : 0;
    default:
      throw new Error(`memory KV: unsupported ${name}`);
  }
}
