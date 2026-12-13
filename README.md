# OG Ponytail AI try-on

AI ponytail try-on for OG Ponytail (ogponytail.com.au), built by Revlient. Customers take two photos (back of head and a hair close-up). The app reads their hair, matches an OG Ponytail shade with the stylists' rules, picks a size and length, renders three looks on their own photo, and adds the chosen look to the store's cart.

Runs standalone at `/` and inside the Shopify product page through `/embed` (see "Shopify embed").

## How it works
1. **Consent**, then **guided capture**: live camera with a framing guide (5-second timer for the back photo) or upload. An in-browser check blocks blurry, dark or tiny photos before anything is sent (`lib/quality.ts`, thresholds in `QUALITY`).
2. **`/api/analyze`**: the vision model returns hair facts only: colour level, reflect, dimension, texture, thickness, length, whether hair is visible and usable (`lib/looks.ts` schema, prompt in `lib/pipeline.ts`). It never picks products.
3. **Shade match** (`lib/match.ts`): scores every launch shade against the stylist rules in `config/settings.ts` → best shade, backup shade (flagged "also close" when the scores are near), confidence. Size comes from thickness (glam goal steps up a size), length from the goal, filtered by Shopify stock.
4. **Three looks** (`buildLooks`): best match, a longer length, a different finish.
5. **`/api/generate`**: renders one look on the customer's photo, with the shade's back-view product photo as a reference image when set.
6. **Compare and buy**: before/after slider, shade switcher, download, add to bag. In the embed the store page adds to its own cart (`/cart/add.js`); standalone uses a Storefront checkout, or a cart permalink without a token.
7. **Stylist hand-off**: WhatsApp with the match pre-written (or the enquiry page). Optional phone/email capture forwarded to a webhook, off by default.

Photos are decoded in memory and never written anywhere. Only a SHA-256 of the back photo is kept (1 hour) to bind renders to the photo that was analysed.

## Settings (`config/settings.ts`)
Everything the team edits: brand (name, logo, colours, fonts), the 8 launch shades (code, name, swatch, level, reflect, prompt text, reference photo), the 6 sizes and their Shopify handles, lengths, finishes, stylist rules, limits, costs, quality thresholds, hand-off. Products, variants, prices and stock come from Shopify at runtime.

Shade `name` must match the Shopify **OG Shade** option value; lengths must match **Ponytail Length** (`"18 inch"`). If those change in Shopify, update `SHOPIFY_OPTIONS` or the shade names.

## Shopify embed
Theme editor → product template → **Add block → Custom Liquid** (below the buy buttons) → paste `shopify/og-tryon-button.liquid`, replacing `TRYON_APP_URL`.

The button opens the try-on full screen in an iframe with that product preselected (a size product preselects the size; a shade product notes the shade). Adding to bag goes into the theme's own cart, so discounts and cart apps keep working, then goes to `/cart` (`data-after-add="stay"` keeps the customer on the page and fires `og-tryon:added`).

Why a script + Custom Liquid block rather than a theme app block: it works in any Online Store 2.0 theme today, the team can move or remove it in the theme editor, and there is no Shopify app to build, review and install. An app block would add an app extension and partner-app setup for the same result.

## Tracking
`tryon_started`, `looks_generated` and `add_to_cart` go to GA4 (`add_to_cart` is the standard ecommerce event) and Meta (`TryOnStarted`, `LooksGenerated` custom; `AddToCart` standard). In the embed they're sent through the store page's own `gtag`/`fbq`, so the store's consent banner and IDs apply. The standalone page loads tags only when the IDs below are set.

## Env vars
| Var | Required | What it does |
|---|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | one of these two | Google AI Studio key. When set, analysis and images go straight to Google's Gemini API (Nano Banana) instead of AI Gateway. Image models need billing on the Google project; the free tier allows 0 images |
| `AI_GATEWAY_API_KEY` | one of these two | AI Gateway auth, used when no Google key is set. On Vercel, OIDC is used automatically (the team needs a card on file) |
| `ANALYSIS_MODEL` | no | Vision model for hair analysis (default `gemini-3-flash-preview` direct, `google/gemini-3-flash` via Gateway) |
| `IMAGE_MODEL`, `IMAGE_MODEL_FALLBACK` | no | Image models for the looks (default `gemini-3.1-flash-image`, then `gemini-2.5-flash-image` direct) |
| `SHOPIFY_STORE_DOMAIN` | yes | Store domain, e.g. `ogponytail.com.au`. Catalogue, cart links, allowed embed origins |
| `SHOPIFY_STOREFRONT_TOKEN` | yes for prices | Storefront API public access token. Without it: no prices shown, cart uses a permalink |
| `SHOPIFY_API_VERSION` | no | Storefront API version (default `2026-10`) |
| `SHOPIFY_COUNTRY` | no | Market for prices and checkout (default `AU`) |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | yes in production | Upstash / Vercel KV for limits, try-on sessions and the spend cap. `UPSTASH_REDIS_REST_URL` / `_TOKEN` also work. Without them production refuses AI calls; dev/preview use memory |
| `MONTHLY_AI_BUDGET_USD` | yes in production | Monthly AI spend cap in US$. When reached, customers get the stylist hand-off instead |
| `RATE_LIMIT_SALT` | recommended | Salt for hashing IPs used as customer ids |
| `WHATSAPP_NUMBER` | recommended | Stylist WhatsApp number in international format (`61…`). Without it the button links to the enquiry page |
| `LEAD_WEBHOOK_URL` | no | Where the optional phone/email capture is sent (needs `HANDOFF.leadCapture.enabled`) |
| `EMBED_ALLOWED_ORIGINS` | no | Extra comma-separated origins allowed to embed the try-on |
| `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_META_PIXEL_ID` | no | Tags for the standalone page only |
| `ACCESS_CODE` | no | Lock a preview behind a code |

## Costs and limits
Estimated US$0.22 per try-on: 1 analysis (~$0.01) + 3 images (~$0.07). Every AI call logs one JSON line, `{"evt":"ai_cost", kind, tryOnId, usd, estimated, tryOnUsd, monthUsd}`, using the Gateway's reported cost when available. Defaults (in `LIMITS`): 5 try-ons per customer per hour, 12 per day, 9 renders per try-on (3 looks plus shade switches and retries).

## Accuracy tuning
```
npm run accuracy -- path/to/test-photos            # analysis + match only, ~US$0.01 a case
npm run accuracy -- path/to/test-photos --images   # also renders the three looks
```
One folder per case with `back.jpg`, `closeup.jpg` and optionally `expected.txt` (the shade code a stylist would pick). Writes `accuracy-reports/<timestamp>/index.html` and `report.json`: what the model read, matched shade, backup, confidence, exact/top-2 hit rate, and renders. Reports hold test photos, so the folder is git-ignored.

## Run
```
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build      # must pass before pushing
```
