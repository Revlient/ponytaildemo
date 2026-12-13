// GA4 + Meta Pixel events. Inside the Shopify embed, events go to the store page (embed.js),
// which sends them through the store's own gtag/fbq. Standalone, they go to the tags loaded
// by components/Analytics.tsx (NEXT_PUBLIC_GA4_ID / NEXT_PUBLIC_META_PIXEL_ID).

import { postToParent } from "./bridge";

export type TrackEvent =
  | { name: "tryon_started"; params: { goal: string; product?: string } }
  | { name: "looks_generated"; params: { shade: string; confidence: number; looks: number } }
  | { name: "add_to_cart"; params: { variantId: string; itemName: string; variant: string; price: number; currency: string } };

type W = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };

export function track(e: TrackEvent) {
  if (postToParent({ type: "track", event: e })) return;
  sendTo(window as W, e);
}

// Same mapping is mirrored in public/embed.js for the store page.
export function sendTo(w: W, e: TrackEvent) {
  try {
    if (e.name === "add_to_cart") {
      const p = e.params;
      w.gtag?.("event", "add_to_cart", {
        currency: p.currency,
        value: p.price,
        items: [{ item_id: p.variantId, item_name: p.itemName, item_variant: p.variant, price: p.price, quantity: 1 }],
        tryon: true,
      });
      w.fbq?.("track", "AddToCart", { content_ids: [p.variantId], content_type: "product", value: p.price, currency: p.currency });
    } else {
      w.gtag?.("event", e.name, e.params);
      w.fbq?.("trackCustom", e.name === "tryon_started" ? "TryOnStarted" : "LooksGenerated", e.params);
    }
  } catch {}
}
