import { generateText, Output } from "ai";
import { SHADES } from "@/lib/catalog";
import { analysisSchema, buildLooks, GOALS, type Goal } from "@/lib/looks";
import { checkAccess, errorMessage, json, parseDataUrl, rateLimit } from "@/lib/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.ANALYSIS_MODEL || "google/gemini-3-flash";

const shadeList = SHADES.map(
  (s) => `- ${s.code} (${s.label} ${s.name}, ${s.family}): ${s.prompt}`,
).join("\n");

const INSTRUCTIONS = `You are the colour-match specialist for a clip-in ponytail extension brand.
You get two photos from a customer:
Photo 1: the back of their head (ideally with their hair tied where they would wear a ponytail).
Photo 2: a close-up of their natural hair.

Do three things.
1. Check the photos. canProceed is false only if photo 1 cannot be used (no head, face-on selfie, very blurry, far too dark, not a real person). List short, friendly fixes in issues. Mention lighting if colour is hard to read, but still proceed when you can.
2. Describe the hair: colour, level 1-10, undertone, dimension, texture, thickness, current length, whether it is already tied in a ponytail and how high.
3. Pick the best matching shade from this catalogue, plus the next best alternate (must differ from primary).
   Judge colour from the mid-lengths and ends, because that is the part that shows above a ponytail, not the roots or the scalp.
   Allow for warm indoor light or phone filters. Prefer the slightly darker shade when torn between two, since darker blends more forgivingly.
   If the hair is clearly highlighted or balayaged brown-to-caramel, B4-27 is usually right.

Catalogue shades (use the code exactly):
${shadeList}

Write reason and issues to the customer in warm, plain English, max 2 sentences each. Do not comment on the person's face, body or anything other than hair.`;

export async function POST(req: Request) {
  if (!checkAccess(req)) return json({ error: "This demo needs an access code." }, 401);
  if (!rateLimit(req, "analyze", 20)) {
    return json({ error: "That's a lot of try-ons for one hour. Please come back a little later." }, 429);
  }

  let body: { back?: unknown; closeup?: unknown; goal?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }

  const back = parseDataUrl(body.back);
  const closeup = parseDataUrl(body.closeup);
  if (!back || !closeup) return json({ error: "Please add both photos (JPG or PNG, under 4 MB)." }, 400);
  const goal: Goal = GOALS.includes(body.goal as Goal) ? (body.goal as Goal) : "everyday";

  try {
    const { output } = await generateText({
      model: MODEL,
      system: INSTRUCTIONS,
      output: Output.object({ schema: analysisSchema }),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Photo 1 (back of head):" },
            { type: "image", image: back.bytes, mediaType: back.mediaType },
            { type: "text", text: "Photo 2 (close-up of natural hair):" },
            { type: "image", image: closeup.bytes, mediaType: closeup.mediaType },
            { type: "text", text: `The customer wants a ${goal === "long" ? "extra-long" : goal === "glam" ? "glam, voluminous" : "natural, everyday"} ponytail.` },
          ],
        },
      ],
    });

    if (output.shadeMatch.alternate === output.shadeMatch.primary) {
      const i = SHADES.findIndex((s) => s.code === output.shadeMatch.primary);
      output.shadeMatch.alternate = SHADES[Math.min(i + 1, SHADES.length - 1)].code;
    }

    return json({ analysis: output, looks: output.photoCheck.canProceed ? buildLooks(output, goal) : [] });
  } catch (e) {
    console.error("analyze failed", e);
    return json({ error: "Our stylist AI couldn't read those photos. Please try again.", detail: errorMessage(e) }, 502);
  }
}
