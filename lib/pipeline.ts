// The AI pipeline, shared by the API routes and scripts/accuracy.ts.
// Prompts live here, server-side only. The browser never sends prompt text.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { generateText, Output } from "ai";
import { LENGTHS, REFLECTS, STYLES, type ShadeDef, type SizeDef } from "@/config/settings";
import { analysisSchema, type Analysis, type Goal } from "./looks";
import { model as resolveModel, provider } from "./models";

// Model ids. With a Google API key the defaults switch to Google's own ids (see lib/models.ts).
const direct = provider === "google";
export const ANALYSIS_MODEL = process.env.ANALYSIS_MODEL || (direct ? "gemini-3-flash-preview" : "google/gemini-3-flash");
export const IMAGE_MODELS = [
  process.env.IMAGE_MODEL || (direct ? "gemini-3.1-flash-image" : "google/gemini-3.1-flash-image"),
  process.env.IMAGE_MODEL_FALLBACK || (direct ? "gemini-2.5-flash-image" : "google/gemini-nano-banana-2.1"),
];

export type Photo = { bytes: Uint8Array; mediaType: string };

const ANALYSIS_INSTRUCTIONS = `You are the colour specialist for a clip-in ponytail extension brand.
You get two photos from a customer:
Photo 1: the back of their head (ideally with their hair tied where they would wear a ponytail).
Photo 2: a close-up of their natural hair.

Report facts about the hair only. Do not recommend products or shades.
1. Photo check. backUsable is false only if photo 1 cannot be used (no head, face-on selfie, very blurry, far too dark, not a real person).
   hairVisible is false if neither photo shows enough of the natural lengths to judge colour.
   List short, friendly fixes in issues. Mention lighting when it skews colour, but still report your best reading.
2. Hair. Judge colour from the mid-lengths and ends, because that is what shows next to a ponytail, not the roots or scalp.
   Allow for warm indoor light, phone filters and flash. Level is 1 (black) to 10 (lightest blonde), one decimal allowed.
   Reflect is one of: ${REFLECTS.join(", ")}.
   Thickness is overall density: a thin ponytail or scalp showing through is fine; a ponytail thicker than a thumb is thick.
3. colourConfidence: how reliably the true colour can be read from these photos (100 = daylight, sharp, no filter).

Write issues and colorDescription to the customer in warm, plain English, max 2 sentences each.
Do not comment on the person's face, body or anything other than hair.`;

export const goalText = (goal: Goal) =>
  goal === "long" ? "an extra-long ponytail" : goal === "glam" ? "a glam, voluminous ponytail" : "a natural, everyday ponytail";

export async function analyzePhotos(back: Photo, closeup: Photo, goal: Goal) {
  const result = await generateText({
    model: resolveModel(ANALYSIS_MODEL),
    system: ANALYSIS_INSTRUCTIONS,
    output: Output.object({ schema: analysisSchema }),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: "Photo 1 (back of head):" },
          { type: "file", data: back.bytes, mediaType: back.mediaType },
          { type: "text", text: "Photo 2 (close-up of natural hair):" },
          { type: "file", data: closeup.bytes, mediaType: closeup.mediaType },
          { type: "text", text: `The customer wants ${goalText(goal)}.` },
        ],
      },
    ],
  });
  const analysis: Analysis = result.output;
  analysis.hair.level = Math.round(analysis.hair.level * 10) / 10;
  return { analysis, model: ANALYSIS_MODEL, providerMetadata: result.providerMetadata };
}

export type Placement = { tied: boolean; height: "low" | "mid" | "high" | "none" };

export function buildImagePrompt(o: {
  size: SizeDef;
  shade: ShadeDef;
  inches: number;
  styleId: string;
  placement: Placement;
  hasReference: boolean;
}) {
  const style = STYLES.find((s) => s.id === o.styleId) ?? STYLES[0];
  const where = o.placement.tied
    ? `Attach it exactly where the customer's own hair is already tied (${o.placement.height === "none" ? "their existing ponytail" : `their ${o.placement.height} ponytail`}).`
    : "Their hair is loose: first gather it neatly into a mid-height ponytail at the crown, then attach the extension there.";
  const ref = o.hasReference
    ? `The THIRD image is the real product, shade "${o.shade.name}", photographed from behind: match its exact colour, tone, shine and strand texture. Do not copy its model, background or framing.`
    : "";

  return `Edit the FIRST image, a real customer photo for a hair-extension virtual try-on. The SECOND image is a close-up of the same customer's natural hair, for colour reference only; do not copy its framing. ${ref}

Add a ${o.inches}-inch clip-in ponytail extension:
- Volume: ${o.size.grams} g, ${o.size.volume}.
- Finish: ${style.prompt}.
- Shade ${o.shade.code} "${o.shade.name}": ${o.shade.prompt}. It should look like the customer's own hair continuing into the ponytail.
- ${where}
- Measured from the tie, the ponytail falls to ${LENGTHS[o.inches] ?? "the middle of the back"}.
- Realistic strands, flyaways and shine.
- Hide the attachment: wrap a small section of hair around the base, so no clip or elastic shows.

Keep everything else identical: head shape, hairline, roots, skin, ears, neck, clothing, background, lighting, colour grading, camera angle, framing and proportions. Do not add people, faces, text, logos, jewellery or accessories. Return a single photorealistic photo.`;
}

const RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9"] as const;
export function nearestRatio(r: number) {
  let best: string = "3:4";
  let diff = Infinity;
  for (const s of RATIOS) {
    const [w, h] = s.split(":").map(Number);
    const d = Math.abs(Math.log(w / h) - Math.log(r));
    if (d < diff) {
      diff = d;
      best = s;
    }
  }
  return best;
}

// ── Reference (back-view product) photos ──
const refCache = new Map<string, Photo | null>();
const ALLOWED_HOSTS = () => {
  const hosts = ["cdn.shopify.com"];
  if (process.env.SHOPIFY_STORE_DOMAIN) hosts.push(process.env.SHOPIFY_STORE_DOMAIN.replace(/^https?:\/\//, "").replace(/\/.*/, ""));
  return hosts;
};

export async function loadReference(src: string | undefined, origin?: string): Promise<Photo | null> {
  if (!src) return null;
  if (refCache.has(src)) return refCache.get(src)!;
  let photo: Photo | null = null;
  try {
    if (src.startsWith("/")) {
      const file = path.join(process.cwd(), "public", path.normalize(src).replace(/^(\.\.[/\\])+/, ""));
      try {
        photo = { bytes: await readFile(file), mediaType: mediaTypeOf(src) };
      } catch {
        if (origin) photo = await fetchImage(new URL(src, origin).toString());
      }
    } else {
      const u = new URL(src);
      if (u.protocol === "https:" && ALLOWED_HOSTS().includes(u.hostname)) photo = await fetchImage(u.toString());
    }
  } catch (e) {
    console.error("reference image failed", src, e);
  }
  refCache.set(src, photo);
  return photo;
}

async function fetchImage(url: string): Promise<Photo | null> {
  const res = await fetch(url);
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !/^image\/(jpeg|png|webp)/.test(type)) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  return bytes.length < 6 * 1024 * 1024 ? { bytes, mediaType: type.split(";")[0] } : null;
}

const mediaTypeOf = (p: string) => (/\.png$/i.test(p) ? "image/png" : /\.webp$/i.test(p) ? "image/webp" : "image/jpeg");

// One look. Tries the main image model then the fallback; returns the first image produced.
export async function renderLook(o: {
  back: Photo;
  closeup: Photo;
  reference: Photo | null;
  prompt: string;
  aspectRatio: string;
}) {
  let lastError: unknown;
  for (const model of IMAGE_MODELS) {
    for (const withConfig of [true, false]) {
      try {
        const result = await generateText({
          model: resolveModel(model),
          providerOptions: {
            google: withConfig
              ? { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: o.aspectRatio } }
              : { responseModalities: ["TEXT", "IMAGE"] },
          },
          messages: [
            {
              role: "user",
              content: [
                { type: "file", data: o.back.bytes, mediaType: o.back.mediaType },
                { type: "file", data: o.closeup.bytes, mediaType: o.closeup.mediaType },
                ...(o.reference ? [{ type: "file" as const, data: o.reference.bytes, mediaType: o.reference.mediaType }] : []),
                { type: "text", text: o.prompt },
              ],
            },
          ],
        });
        const img = result.files.find((f) => f.mediaType.startsWith("image/"));
        if (img) return { ok: true as const, image: `data:${img.mediaType};base64,${img.base64}`, model, providerMetadata: result.providerMetadata };
        lastError = new Error(`No image returned${result.text ? `: ${result.text.slice(0, 160)}` : ""}`);
        break; // answered without an image; a config retry won't help, try the next model
      } catch (e) {
        lastError = e;
        console.error(`generate failed (${model}, config=${withConfig})`, e);
      }
    }
  }
  return { ok: false as const, error: lastError };
}
