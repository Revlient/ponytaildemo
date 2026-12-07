# Ponytail AI try-on: demo storefront

Next.js 16 site for a clip-in ponytail brand. Customers upload two photos (back of head and a hair close-up). The AI matches their shade from the catalogue and generates three ponytail looks on their own photo.

## How it works
- `/api/analyze`: Gemini 3 Flash (vision) reads shade, texture, thickness and length, then picks a primary and an alternate shade from `lib/catalog.ts`. Looks are built in code (`lib/looks.ts`), so the catalogue decides what's recommended.
- `/api/generate`: Nano Banana 2 (`google/gemini-3.1-flash-image`) edits the back-of-head photo to add the chosen ponytail. Falls back to `google/gemini-nano-banana-2.1`.
- Both run through Vercel AI Gateway. On Vercel no key is needed (OIDC). Run locally with `AI_GATEWAY_API_KEY`.
- Photos are resized in the browser and never stored.

## Demo samples
The try-on has a "No photos to hand?" row with 4 sample customers (free Unsplash photos: black, dark brown, curly blonde, ash blonde). Tapping one fills both photo slots; the close-up is cropped in the browser. `/api/sample` proxies only the ids in `lib/samples.ts`. Remove the row for production.

## Swap in the client
Edit `lib/catalog.ts`: brand name, shades (with descriptions the AI reads), products, prices and currency.

## Env vars (all optional)
- `DEMO_ACCESS_CODE`: require a code before any AI call
- `IMAGE_MODEL`, `IMAGE_MODEL_FALLBACK`, `ANALYSIS_MODEL`: override models

## Deploy
`npx vercel deploy --prod` from this folder.
