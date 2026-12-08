# Ponytail AI try-on demo (Revlient client pitch)

Demo storefront for a clip-in ponytail extension brand. A customer uploads a back-of-head photo and a hair close-up; the AI matches their shade from the catalogue and renders three ponytail looks on their own photo. Brand "Maison Mane" and the catalogue are samples until the client's real data arrives.

Live: https://ponytail-ai-demo.vercel.app (Vercel project `ponytail-ai-demo`, team `revlients-projects`). Every push to `main` deploys to production.

## Stack
- Next.js 16 App Router, React 19, TypeScript, plain CSS (`app/globals.css`, no Tailwind)
- AI SDK 7 (`ai`) through Vercel AI Gateway, model ids as strings
  - Analysis: `google/gemini-3-flash` (vision + structured output)
  - Images: `google/gemini-3.1-flash-image` (Nano Banana 2), fallback `google/gemini-nano-banana-2.1`
- No database; photos are processed in memory and never stored

## Map
- `lib/catalog.ts`: brand, 12 shades (codes, colours, text the AI reads), 3 products × 18/22/26 in, prices. Single source of truth.
- `lib/looks.ts`: zod schema for the analysis + `buildLooks()`. Recommendations are deterministic from the analysis; the image model never picks products.
- `lib/samples.ts` + `app/api/sample/route.ts`: 4 demo customers (Unsplash), proxied by allow-listed id so the browser can crop them.
- `app/api/analyze/route.ts`: photo check, hair profile, primary + alternate shade.
- `app/api/generate/route.ts`: builds the edit prompt from the catalogue and returns one image as a data URL.
- `lib/server.ts`: per-IP rate limit (in-memory), optional `DEMO_ACCESS_CODE`, data-URL validation.
- `components/TryOn.tsx`: upload → analysing → results (profile + 3 looks, before/after slider, change shade, add to bag).
- `components/PonytailArt.tsx`, `HeroArt.tsx`: SVG illustrations coloured from the shade data.

## Run
```
npm install
npm run dev        # http://localhost:3000
npm run build      # must pass before pushing
```
AI calls need gateway auth locally: put `AI_GATEWAY_API_KEY` in `.env.local` (Vercel → AI Gateway → API keys), or `npx vercel link` then `npx vercel env pull` for a short-lived OIDC token. On Vercel it works with no key.

Optional env: `DEMO_ACCESS_CODE`, `ANALYSIS_MODEL`, `IMAGE_MODEL`, `IMAGE_MODEL_FALLBACK`.

## Known status
- AI Gateway on `revlients-projects` needs a credit card added before any AI call succeeds (error says "To use free AI Gateway credit, add a credit card"). Everything else works.
- About $0.20 per full try-on (analysis + 3 images at ~$0.067).

## Conventions
- Change shades, products or prices only in `lib/catalog.ts`; the UI and prompts read from it.
- Keep prompts server-side; never accept prompt text from the client.
- Never store customer photos. Values from the AI are rendered as text, never HTML.
- Mobile first: check 390 px wide as well as desktop. Respect `prefers-reduced-motion` and dark mode.
- Run `npx tsc --noEmit` and `npm run build` before committing.

## Likely next steps
- Swap in the client's brand, shade chart, products and prices once the discovery questions are answered
- Pass each product's back-view photo as a reference image to the generate route for more faithful results
- One-photo mode (back of head only) if the client wants a simpler flow
- Phone/OTP gate before results; send leads to their CRM or WhatsApp
- Embed in their existing store (Shopify app block or iframe) instead of a standalone site
