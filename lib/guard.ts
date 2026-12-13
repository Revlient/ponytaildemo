import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { LIMITS } from "@/config/settings";
import { cmd, kvConfigured, kvReady, pipeline } from "./kv";

// Customer identity for limits: a salted hash of the IP. Raw IPs are never written to the store.
export function customerId(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  return createHash("sha256").update(`${process.env.RATE_LIMIT_SALT || "og-tryon"}:${ip}`).digest("hex").slice(0, 24);
}

export const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

// Fixed-window counter. Returns false once `max` is exceeded in the current window.
export async function limit(who: string, name: string, max: number, windowSec: number) {
  const bucket = Math.floor(Date.now() / 1000 / windowSec);
  const key = `rl:${name}:${who}:${bucket}`;
  const [n] = await pipeline([["INCR", key], ["EXPIRE", key, windowSec]]);
  return Number(n) <= max;
}

// ── Monthly AI spend cap ──
const MICRO = 1_000_000;
const monthKey = () => `spend:${new Date().toISOString().slice(0, 7)}`;

function budgetMicros(): number | null {
  const raw = process.env.MONTHLY_AI_BUDGET_USD;
  if (!raw) return process.env.VERCEL_ENV === "production" ? 0 : null; // production must set a budget
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * MICRO) : 0;
}

export type Refusal = { status: number; code: "unavailable" | "budget" | "rate_limited" | "expired" | "bad_request"; error: string };

export function storeRefusal(): Refusal | null {
  if (kvReady()) return null;
  console.error(JSON.stringify({ evt: "tryon_config_error", reason: "KV store not configured in production" }));
  return { status: 503, code: "unavailable", error: "The try-on is resting for a moment. Our stylists can still match you." };
}

// Reserve the estimated cost before calling the model. Returns a ticket to settle or refund.
export async function reserveSpend(usd: number): Promise<{ ok: true; micros: number } | { ok: false }> {
  const cap = budgetMicros();
  const micros = Math.round(usd * MICRO);
  if (cap === 0) {
    console.error(JSON.stringify({ evt: "tryon_config_error", reason: "MONTHLY_AI_BUDGET_USD missing or 0" }));
    return { ok: false };
  }
  const key = monthKey();
  const [total] = await pipeline([["INCRBY", key, micros], ["EXPIRE", key, 60 * 60 * 24 * 40]]);
  if (cap !== null && Number(total) > cap) {
    await cmd(["DECRBY", key, micros]);
    console.warn(JSON.stringify({ evt: "tryon_budget_reached", monthUsd: (Number(total) - micros) / MICRO, capUsd: cap / MICRO }));
    return { ok: false };
  }
  return { ok: true, micros };
}

export async function refundSpend(ticket: { micros: number }) {
  await cmd(["DECRBY", monthKey(), ticket.micros]).catch(() => {});
}

// Swap the estimate for the real cost and write one log line per AI call.
export async function settleSpend(
  ticket: { micros: number },
  info: { kind: "analysis" | "image"; tryOnId: string; model: string; estimateUsd: number; actualUsd: number | null },
) {
  const actualMicros = info.actualUsd != null ? Math.round(info.actualUsd * MICRO) : ticket.micros;
  const delta = actualMicros - ticket.micros;
  try {
    const cmds: (string | number)[][] = [["INCRBY", `tryon:${info.tryOnId}:cost`, actualMicros], ["EXPIRE", `tryon:${info.tryOnId}:cost`, LIMITS.tryOnTtlSeconds]];
    if (delta) cmds.push(["INCRBY", monthKey(), delta]);
    cmds.push(["GET", monthKey()]);
    const out = await pipeline(cmds);
    const tryOnMicros = Number(out[0]);
    const monthMicros = Number(out[out.length - 1]);
    console.log(
      JSON.stringify({
        evt: "ai_cost",
        kind: info.kind,
        tryOnId: info.tryOnId,
        model: info.model,
        usd: actualMicros / MICRO,
        estimated: info.actualUsd == null,
        tryOnUsd: tryOnMicros / MICRO,
        monthUsd: monthMicros / MICRO,
        store: kvConfigured() ? "kv" : "memory",
      }),
    );
  } catch (e) {
    console.error("settleSpend failed", e);
  }
}

// ── Try-on sessions: bind image renders to one analysed photo and cap renders per try-on ──
export type Placement = { tied: boolean; height: "low" | "mid" | "high" | "none" };
type TryOnRecord = { backHash: string; placement: Placement; who: string };

export async function startTryOn(rec: TryOnRecord) {
  const id = randomUUID();
  await cmd(["SET", `tryon:${id}`, JSON.stringify(rec), "EX", LIMITS.tryOnTtlSeconds]);
  return id;
}

export async function useRender(id: unknown, backHash: string): Promise<{ ok: true; rec: TryOnRecord } | { ok: false; refusal: Refusal }> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) {
    return { ok: false, refusal: { status: 400, code: "expired", error: "Please start the try-on again." } };
  }
  const raw = await cmd(["GET", `tryon:${id}`]);
  if (typeof raw !== "string") {
    return { ok: false, refusal: { status: 410, code: "expired", error: "This try-on has expired. Start again to see new looks." } };
  }
  const rec = JSON.parse(raw) as TryOnRecord;
  if (rec.backHash !== backHash) {
    return { ok: false, refusal: { status: 400, code: "bad_request", error: "Please start the try-on again with this photo." } };
  }
  const key = `tryon:${id}:renders`;
  const [n] = await pipeline([["INCR", key], ["EXPIRE", key, LIMITS.tryOnTtlSeconds]]);
  if (Number(n) > LIMITS.rendersPerTryOn) {
    return { ok: false, refusal: { status: 429, code: "rate_limited", error: "That's every look we can style for this photo. Our stylists can help with more." } };
  }
  return { ok: true, rec };
}

// Hand a render back when it failed on our side, so retries don't eat the allowance.
export async function returnRender(id: string) {
  await cmd(["DECRBY", `tryon:${id}:renders`, 1]).catch(() => {});
}

// Cost the AI Gateway reports for a call, if it does (US$).
export function gatewayCost(providerMetadata: unknown): number | null {
  const gw = (providerMetadata as { gateway?: { cost?: unknown } } | undefined)?.gateway;
  const n = Number(gw?.cost);
  return Number.isFinite(n) && n > 0 ? n : null;
}
