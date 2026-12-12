import { COSTS, LIMITS } from "@/config/settings";
import { isSizeId, lengthsFor, sizeById } from "@/lib/catalog";
import { customerId, gatewayCost, limit, refundSpend, reserveSpend, settleSpend, sha256, startTryOn, storeRefusal } from "@/lib/guard";
import { buildLooks, canProceed, GOAL_IDS, type Goal } from "@/lib/looks";
import { baseLength, matchShade, pickSize } from "@/lib/match";
import { analyzePhotos } from "@/lib/pipeline";
import { checkAccess, errorMessage, json, parseDataUrl, readJson, refuse } from "@/lib/server";
import { getCatalog } from "@/lib/shopify";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!checkAccess(req)) return json({ error: "This preview needs an access code.", code: "access" }, 401);
  const down = storeRefusal();
  if (down) return refuse(down);

  const who = customerId(req);
  const [hourOk, dayOk] = await Promise.all([
    limit(who, "analyze-h", LIMITS.analysesPerHour, 3600),
    limit(who, "analyze-d", LIMITS.analysesPerDay, 86400),
  ]);
  if (!hourOk || !dayOk) {
    return refuse({ status: 429, code: "rate_limited", error: "That's a lot of try-ons for now. Please come back a little later, or ask our stylists." });
  }

  const body = await readJson(req);
  const back = parseDataUrl(body?.back);
  const closeup = parseDataUrl(body?.closeup);
  if (!body || !back || !closeup) return refuse({ status: 400, code: "bad_request", error: "Please add both photos (JPG or PNG, under 4 MB)." });
  const goal: Goal = GOAL_IDS.includes(body.goal as Goal) ? (body.goal as Goal) : "everyday";
  const preselect = isSizeId(body.size) ? body.size : undefined;

  const ticket = await reserveSpend(COSTS.analysisUsd);
  if (!ticket.ok) return refuse({ status: 503, code: "budget", error: "The AI try-on is fully booked this month. Our stylists can match you personally." });

  const tryOnLog = crypto.randomUUID();
  let result;
  try {
    result = await analyzePhotos(back, closeup, goal);
  } catch (e) {
    await refundSpend(ticket);
    console.error("analyze failed", e);
    return json({ error: "We couldn't read those photos. Please try again.", detail: errorMessage(e) }, 502);
  }

  const { analysis } = result;
  if (!canProceed(analysis)) {
    await settleSpend(ticket, { kind: "analysis", tryOnId: tryOnLog, model: result.model, estimateUsd: COSTS.analysisUsd, actualUsd: gatewayCost(result.providerMetadata) });
    return json({ analysis, retake: true });
  }

  const match = matchShade(analysis.hair, analysis.colourConfidence);
  const catalog = await getCatalog();
  const looks = buildLooks(analysis.hair, match, {
    size: pickSize(analysis.hair, goal, preselect),
    baseInches: baseLength(goal),
    lengthsFor: (id) => lengthsFor(catalog, sizeById(id)!, match.primary),
  });
  const tryOnId = await startTryOn({
    backHash: sha256(back.bytes),
    placement: { tied: analysis.hair.tiedInPonytail, height: analysis.hair.ponytailHeight },
    who,
  });
  await settleSpend(ticket, { kind: "analysis", tryOnId, model: result.model, estimateUsd: COSTS.analysisUsd, actualUsd: gatewayCost(result.providerMetadata) });

  return json({ analysis, match, looks, tryOnId });
}
