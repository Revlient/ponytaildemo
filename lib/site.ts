import "server-only";
import { HANDOFF } from "@/config/settings";

// Server-only values the pages hand to the client components.
export const whatsappNumber = () => {
  const n = (process.env.WHATSAPP_NUMBER || "").replace(/\D/g, "");
  return n.length >= 8 ? n : null;
};

export const leadCaptureOn = () => HANDOFF.leadCapture.enabled && !!process.env.LEAD_WEBHOOK_URL;

// Store origins allowed to embed the try-on and receive its messages.
export function frameOrigins() {
  const list = ["https://*.myshopify.com", "https://admin.shopify.com"];
  const domain = (process.env.SHOPIFY_STORE_DOMAIN || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (domain) list.push(`https://${domain}`, `https://www.${domain.replace(/^www\./, "")}`);
  for (const o of (process.env.EMBED_ALLOWED_ORIGINS || "").split(",").map((x) => x.trim()).filter(Boolean)) list.push(o);
  return [...new Set(list)];
}

export function allowedParent(origin: unknown): string | null {
  if (typeof origin !== "string") return null;
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.origin !== origin) return null;
  const ok = frameOrigins().some((p) =>
    p.startsWith("https://*.") ? u.hostname.endsWith(p.slice("https://*".length)) : p === origin,
  );
  return ok ? origin : null;
}

export const showPlaceholderBadge = () => process.env.VERCEL_ENV !== "production";
