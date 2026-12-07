import { generateText } from "ai";
import { LENGTH_FALL, productById, shadeByCode } from "@/lib/catalog";
import { checkAccess, errorMessage, json, parseDataUrl, rateLimit } from "@/lib/server";

export const runtime = "nodejs";
export const maxDuration = 90;

const MODELS = [
  process.env.IMAGE_MODEL || "google/gemini-3.1-flash-image", // Nano Banana 2
  process.env.IMAGE_MODEL_FALLBACK || "google/gemini-nano-banana-2.1",
];

const RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9"] as const;

function nearestRatio(r: number) {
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

type Placement = { tied: boolean; height: "low" | "mid" | "high" | "none" };

function buildPrompt(opts: {
  productPrompt: string;
  shadeName: string;
  shadeLabel: string;
  shadePrompt: string;
  inches: number;
  placement: Placement;
}) {
  const { productPrompt, shadeName, shadeLabel, shadePrompt, inches, placement } = opts;
  const where = placement.tied
    ? `Attach it exactly where the customer's own hair is already tied (${placement.height === "none" ? "their existing ponytail" : `their ${placement.height} ponytail`}).`
    : "Their hair is loose: first gather it neatly into a mid-height ponytail at the crown, then attach the extension there.";

  return `Edit the FIRST image, a real customer photo for a hair-extension virtual try-on. The SECOND image is a close-up of the same customer's natural hair, for colour reference only; do not copy its framing.

Add a ${inches}-inch clip-in ponytail extension:
- Style: ${productPrompt}.
- Shade ${shadeLabel} "${shadeName}": ${shadePrompt}. It should look like the customer's own hair colour continuing into the ponytail.
- ${where}
- Measured from the tie, the ponytail falls to ${LENGTH_FALL[inches] ?? "the middle of the back"}.
- Full, healthy, natural volume, noticeably fuller than the customer's own ponytail. Realistic strands, flyaways and shine.
- Hide the attachment: wrap a small section of hair around the base, so no clip or elastic shows.

Keep everything else identical: head shape, hairline, roots, skin, ears, neck, clothing, background, lighting, colour grading, camera angle, framing and proportions. Do not add people, faces, text, logos, jewellery or accessories. Return a single photorealistic photo.`;
}

export async function POST(req: Request) {
  if (!checkAccess(req)) return json({ error: "This demo needs an access code." }, 401);
  if (!rateLimit(req, "generate", 45)) {
    return json({ error: "Image limit reached for this hour. Please try again a little later." }, 429);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }

  const back = parseDataUrl(body.back);
  const closeup = parseDataUrl(body.closeup);
  const product = productById(String(body.product));
  const shade = shadeByCode(String(body.shade));
  const inches = Number(body.inches);
  if (!back || !closeup || !product || !shade || !product.lengths.some((l) => l.inches === inches)) {
    return json({ error: "Missing or invalid look." }, 400);
  }
  const heights = ["low", "mid", "high", "none"] as const;
  const placement: Placement = {
    tied: body.tied === true,
    height: heights.includes(body.height as Placement["height"]) ? (body.height as Placement["height"]) : "none",
  };
  const ratio = Number(body.aspect);
  const aspectRatio = Number.isFinite(ratio) && ratio > 0.3 && ratio < 3 ? nearestRatio(ratio) : "3:4";

  const prompt = buildPrompt({
    productPrompt: product.prompt,
    shadeName: shade.name,
    shadeLabel: shade.label,
    shadePrompt: shade.prompt,
    inches,
    placement,
  });

  let lastError: unknown;
  for (const model of MODELS) {
    for (const withConfig of [true, false]) {
      try {
        const result = await generateText({
          model,
          providerOptions: {
            google: withConfig
              ? { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio } }
              : { responseModalities: ["TEXT", "IMAGE"] },
          },
          messages: [
            {
              role: "user",
              content: [
                { type: "image", image: back.bytes, mediaType: back.mediaType },
                { type: "image", image: closeup.bytes, mediaType: closeup.mediaType },
                { type: "text", text: prompt },
              ],
            },
          ],
        });
        const img = result.files.find((f) => f.mediaType.startsWith("image/"));
        if (img) {
          return json({ image: `data:${img.mediaType};base64,${img.base64}`, model });
        }
        lastError = new Error(`No image returned${result.text ? `: ${result.text.slice(0, 160)}` : ""}`);
        break; // the model answered without an image; config retry won't help, try the next model
      } catch (e) {
        lastError = e;
        console.error(`generate failed (${model}, config=${withConfig})`, e);
      }
    }
  }

  return json(
    { error: "We couldn't style this one. Tap retry, or try a clearer back-of-head photo.", detail: errorMessage(lastError) },
    502,
  );
}
