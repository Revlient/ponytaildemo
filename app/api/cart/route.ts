import { isShadeCode, isSizeId, variantFor } from "@/lib/catalog";
import { checkAccess, errorMessage, json, readJson } from "@/lib/server";
import { cartPermalink, createCheckout, getCatalog } from "@/lib/shopify";

export const runtime = "nodejs";

// Standalone checkout: Storefront cart → checkout URL, or a cart permalink without a token.
// (Inside the Shopify embed the store page adds to its own cart instead; see public/embed.js.)
export async function POST(req: Request) {
  if (!checkAccess(req)) return json({ error: "This preview needs an access code.", code: "access" }, 401);
  const body = await readJson(req);
  const size = body?.size;
  const shade = body?.shade;
  const inches = Number(body?.inches);
  if (!isSizeId(size) || !isShadeCode(shade) || !Number.isFinite(inches)) return json({ error: "Invalid item." }, 400);

  const v = variantFor(await getCatalog(), size, shade, inches);
  if (!v) return json({ error: "That combination isn't in the store yet. Our stylists can help." }, 404);
  if (!v.available) return json({ error: "That one is sold out right now." }, 409);

  try {
    const checkoutUrl = await createCheckout([{ variantId: v.id, quantity: 1 }]);
    if (checkoutUrl) return json({ url: checkoutUrl, mode: "checkout" });
  } catch (e) {
    console.error("cartCreate failed, using permalink", errorMessage(e));
  }
  const url = cartPermalink(v.numericId);
  return url ? json({ url, mode: "permalink" }) : json({ error: "The store isn't connected yet." }, 503);
}
