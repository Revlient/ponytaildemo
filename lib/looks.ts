import { z } from "zod";
import { SHADE_CODES, type ShadeCode, type Texture } from "./catalog";

export const GOALS = ["everyday", "glam", "long"] as const;
export type Goal = (typeof GOALS)[number];

// What the vision model must return about the customer's photos.
export const analysisSchema = z.object({
  photoCheck: z.object({
    canProceed: z
      .boolean()
      .describe("false only if the back-of-head photo is unusable: no head visible, face-on photo, very blurry, very dark, or not a person"),
    issues: z
      .array(z.string())
      .describe("Short, friendly fixes for the customer, e.g. 'Turn so the camera sees the back of your head'. Empty if the photos are good."),
  }),
  hair: z.object({
    colorDescription: z.string().describe("One sentence on the natural colour of the mid-lengths and ends, in plain words"),
    level: z.number().min(1).max(10).describe("Hair colour level, 1 = black, 10 = lightest blonde"),
    undertone: z.enum(["cool", "neutral", "warm"]),
    dimension: z.enum(["solid", "highlighted", "balayage", "ombre"]),
    texture: z.enum(["straight", "wavy", "curly", "coily"]),
    thickness: z.enum(["fine", "medium", "thick"]),
    currentLength: z.enum(["short", "shoulder", "mid-back", "long"]),
    tiedInPonytail: z.boolean(),
    ponytailHeight: z.enum(["low", "mid", "high", "none"]),
  }),
  shadeMatch: z.object({
    primary: z.enum(SHADE_CODES),
    alternate: z.enum(SHADE_CODES),
    confidence: z.number().min(0).max(100),
    reason: z.string().describe("One or two sentences, addressed to the customer, on why this shade blends"),
  }),
});

export type Analysis = z.infer<typeof analysisSchema>;

export type Look = {
  id: string;
  title: string;
  why: string;
  product: Texture;
  shade: ShadeCode;
  inches: 18 | 22 | 26;
};

const textureToProduct = (t: Analysis["hair"]["texture"]): Texture =>
  t === "straight" ? "sleek" : t === "wavy" ? "wave" : "curl";

const altProduct: Record<Texture, Texture> = { sleek: "wave", wave: "sleek", curl: "wave" };

const baseLength: Record<Goal, 18 | 22 | 26> = { everyday: 18, glam: 22, long: 26 };

// Three looks: best match, a length change, and a texture change. Deterministic so the
// catalogue, not the image model, decides what gets recommended.
export function buildLooks(a: Analysis, goal: Goal): Look[] {
  const product = textureToProduct(a.hair.texture);
  const base = baseLength[goal];
  const other = base === 26 ? 22 : ((base + 4) as 22 | 26);
  const shade = a.shadeMatch.primary;
  return [
    {
      id: "match",
      title: "Your best match",
      why: "Matches your texture and shade, so it blends straight out of the box.",
      product,
      shade,
      inches: base,
    },
    {
      id: "length",
      title: other > base ? "Go longer" : "A touch shorter",
      why: other > base ? "Same blend with four more inches of drama." : "Same blend, easier for everyday wear.",
      product,
      shade,
      inches: other,
    },
    {
      id: "texture",
      title: "Try a new texture",
      why: "Your shade, a different finish, for when you want a change.",
      product: altProduct[product],
      shade,
      inches: base,
    },
  ];
}
