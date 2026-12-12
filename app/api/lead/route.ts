import { HANDOFF, LIMITS } from "@/config/settings";
import { isShadeCode, isSizeId, shadeByCode, sizeById } from "@/lib/catalog";
import { customerId, limit } from "@/lib/guard";
import { json, readJson } from "@/lib/server";

export const runtime = "nodejs";

// Optional phone/email capture (HANDOFF.leadCapture.enabled). The lead is forwarded to
// LEAD_WEBHOOK_URL (Shopify Flow, Klaviyo, Zapier, a CRM…) and not stored here.
export async function POST(req: Request) {
  const hook = process.env.LEAD_WEBHOOK_URL;
  if (!HANDOFF.leadCapture.enabled || !hook) return json({ error: "Not available." }, 404);
  if (!(await limit(customerId(req), "lead", LIMITS.leadsPerHour, 3600))) return json({ error: "Please try again later." }, 429);

  const body = await readJson(req);
  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 200) : "";
  const phone = typeof body?.phone === "string" ? body.phone.replace(/[^\d+]/g, "").slice(0, 20) : "";
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validPhone = /^\+?\d{8,15}$/.test(phone);
  if (body?.consent !== true || (!validEmail && !validPhone)) return json({ error: "Please add a valid phone number or email." }, 400);

  const m = (body.match ?? {}) as Record<string, unknown>;
  const shade = isShadeCode(m.shade) ? shadeByCode(m.shade) : undefined;
  const backup = isShadeCode(m.backup) ? shadeByCode(m.backup) : undefined;
  const size = isSizeId(m.size) ? sizeById(m.size) : undefined;
  const payload = {
    source: "ai-try-on",
    at: new Date().toISOString(),
    email: validEmail ? email : null,
    phone: validPhone ? phone : null,
    match: {
      shade: shade ? `${shade.code} ${shade.name}` : null,
      backup: backup ? `${backup.code} ${backup.name}` : null,
      size: size?.name ?? null,
      inches: Number(m.inches) || null,
      confidence: Number(m.confidence) || null,
    },
  };
  try {
    const res = await fetch(hook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) throw new Error(String(res.status));
  } catch (e) {
    console.error("lead webhook failed", e);
    return json({ error: "We couldn't send that. Please use WhatsApp instead." }, 502);
  }
  return json({ ok: true });
}
