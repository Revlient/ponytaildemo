# OG Ponytail try-on: build plan

Production version of the ponytail try-on for OG Ponytail (ogponytail.com.au, Shopify). Provider: Revlient.
Scope is the 11 items we quoted; nothing more.

## What the live store tells us (public catalogue, Dec 2026)
- **Sizes are volume tiers**, six of them: Lite 20 g, Petite 35 g, Mini 50 g, Slim 80 g, Goldilocks 110 g, Goddess 140 g.
- Each size is a product (`lite-og`, `petite-og-12-inch-35-grams`, `mini-og-50-grams`, `slim-og`, `goldilocks-og`, `goddess-og`)
  with options **OG Shade** and **Ponytail Length** (8 to 22 inch; not every size has every length).
- There is also one product per shade (options Volume + Length). We add to cart through the per-size products
  because each one holds every shade × length combination in a single option set.
- Shades are named (Off Black, Dark Brown, Brunette, Caramel Blonde…), some handles carry a code (`1a-off-black`, `1b-dark-brown`, `14-brunette`).
- Products appear to be straight only, so **"a different texture" is a styling change** (sleek / soft waves / curls) of the same product, not another product.

## Decisions
| Area | Decision | Why |
|---|---|---|
| Settings | `config/settings.ts`: brand, 6 sizes, lengths, 8 launch shades, styles, stylist rules, costs, limits | One typed file the team edits; tsc catches typos |
| Products/prices | Storefront API by size handle (AU market). Without a token, the public `products.json` gives variant ids and stock only | Found during the build: public endpoints localise prices to the visitor's country, so only Storefront prices are shown |
| Analysis | Vision model returns hair facts only (level, reflect, dimension, texture, thickness, length, photo checks) | Model never picks shades or products |
| Shade match | `lib/match.ts` scores every launch shade against configurable rules; backup shown when the score gap is small | Deterministic, tunable without prompt changes |
| Looks | Best match (size from thickness rule, length from goal); next longer length; a different styling | Matches quote; preselected product sets the size |
| Images | Back-of-head photo + close-up + the shade's back-view product photo as reference | Faithful colour/texture |
| Safeguards | Consent step first; photos never stored (only a SHA-256 of the back photo, to bind renders to the analysed photo); Upstash/Vercel KV for per-customer limits, per-try-on render allowance and the monthly spend cap (reserve before call, reconcile with Gateway cost after) | Real cost control across serverless instances |
| Missing KV in production | AI calls refused (fail closed) | A spend cap that silently resets per instance is no cap |
| Cart | In the embed: message the store page, which posts to `/cart/add.js` (theme cart, discounts, apps keep working). Standalone: Storefront `cartCreate` → checkout. Fallback: cart permalink | Lands in the right variant in every context |
| Embed | `embed.js` + a Liquid snippet pasted into a **Custom Liquid** block on the product template; opens the try-on in a full-screen iframe with `?product=<handle>` | Works with any Online Store 2.0 theme today, no Shopify app to build, review or install. A theme app block needs a custom app + app extension, which buys little here |
| Tracking | GA4 + Meta events: `tryon_started`, `looks_generated`, `add_to_cart` / `AddToCart`. In the embed they are relayed to the store page's own gtag/fbq; standalone loads the tags from env ids | Store's existing pixels and consent banner keep ownership |
| Hand-off | WhatsApp deep link with the match summary (or enquiry email); optional phone/email form forwarded to a webhook, off by default | Nothing stored on our side |
| Accuracy | `npm run accuracy -- <folder>` runs the real pipeline and writes an HTML + JSON report | Tune rules/prompts against known shades |
| Quality check | In-browser blur + lighting check before upload (free, instant); "hair visible" and usability come from the analysis call, which stops before any image is generated | A separate AI pre-check would add cost and a second wait |

## Commits
1. Plan (this file)
2. Settings file + catalogue helpers, OG Ponytail placeholders, sample brand removed
3. Persistent store: limits, per-try-on allowance, monthly spend cap, cost log
4. Analysis schema + deterministic shade match + looks + analyze route
5. Generate route with reference images
6. Shopify catalogue, cart route
7. Guided capture: consent step, camera framing guide, quality check
8. Results: compare, shade switcher, download, add to cart, stylist hand-off, lead capture
9. Embed page, `embed.js`, Liquid snippet, frame headers
10. GA4 + Meta tracking
11. Accuracy script
12. README + CLAUDE.md
