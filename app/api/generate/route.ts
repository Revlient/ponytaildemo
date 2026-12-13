import { COSTS } from "@/config/settings";
import { isStyleId, shadeByCode, sizeById } from "@/lib/catalog";
import { gatewayCost, refundSpend, reserveSpend, returnRender, settleSpend, sha256, storeRefusal, useRender } from "@/lib/guard";
import { buildImagePrompt, loadReference, nearestRatio, renderLook } from "@/lib/pipeline";
import { checkAccess, errorMessage, json, parseDataUrl, readJson, refuse } from "@/lib/server";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(req: Request) {
  if (!checkAccess(req)) return json({ error: "This preview needs an access code.", code: "access" }, 401);
  const down = storeRefusal();
  if (down) return refuse(down);

  const body = await readJson(req);
  const back = parseDataUrl(body?.back);
  const closeup = parseDataUrl(body?.closeup);
  const size = sizeById(body?.size);
  const shade = shadeByCode(body?.shade);
  const inches = Number(body?.inches);
  const style = body?.style;
  if (!body || !back || !closeup || !size || !shade || !isStyleId(style) || !size.lengths.includes(inches)) {
    return refuse({ status: 400, code: "bad_request", error: "Missing or invalid look." });
  }

  const tryOnId = String(body.tryOnId ?? "");
  const allowed = await useRender(tryOnId, sha256(back.bytes));
  if (!allowed.ok) return refuse(allowed.refusal);

  const ticket = await reserveSpend(COSTS.imageUsd);
  if (!ticket.ok) {
    await returnRender(tryOnId);
    return refuse({ status: 503, code: "budget", error: "The AI try-on is fully booked this month. Our stylists can match you personally." });
  }

  const ratio = Number(body.aspect);
  const reference = await loadReference("referenceImage" in shade ? shade.referenceImage : undefined, new URL(req.url).origin);
  const prompt = buildImagePrompt({ size, shade, inches, styleId: style, placement: allowed.rec.placement, hasReference: !!reference });
  const out = await renderLook({
    back,
    closeup,
    reference,
    prompt,
    aspectRatio: Number.isFinite(ratio) && ratio > 0.3 && ratio < 3 ? nearestRatio(ratio) : "3:4",
  });

  if (!out.ok) {
    await Promise.all([refundSpend(ticket), returnRender(tryOnId)]);
    return json({ error: "We couldn't style this one. Tap retry, or try a clearer back-of-head photo.", detail: errorMessage(out.error) }, 502);
  }
  await settleSpend(ticket, { kind: "image", tryOnId, model: out.model, estimateUsd: COSTS.imageUsd, actualUsd: gatewayCost(out.providerMetadata) });
  return json({ image: out.image });
}
