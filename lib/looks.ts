import { z } from "zod";
import {
  DIMENSIONS, GOALS, REFLECTS, SIZES,
  type Goal, type ShadeCode, type SizeId, type StyleId,
} from "@/config/settings";
import type { ShadeMatch } from "./match";

export { GOALS };
export type { Goal };
export const GOAL_IDS = GOALS.map((g) => g.id) as [Goal, ...Goal[]];

// What the vision model returns. Facts about the hair only: it never picks shades or products.
export const analysisSchema = z.object({
  photoCheck: z.object({
    backUsable: z
      .boolean()
      .describe("false if photo 1 is unusable: no head, face-on selfie, very blurry, far too dark, or not a real person"),
    hairVisible: z
      .boolean()
      .describe("true if the natural hair lengths are clearly visible in at least one photo, enough to judge colour"),
    lighting: z.enum(["good", "dim", "warm-cast", "cool-cast", "harsh", "filtered"]).describe("Lighting in the close-up"),
    issues: z
      .array(z.string())
      .describe("Short, friendly fixes for the customer, e.g. 'Turn so the camera sees the back of your head'. Empty if the photos are good."),
  }),
  hair: z.object({
    colorDescription: z.string().describe("One sentence on the natural colour of the mid-lengths and ends, in plain words"),
    level: z.number().min(1).max(10).describe("Colour level of the mid-lengths and ends, 1 = black, 10 = lightest blonde, one decimal allowed"),
    reflect: z.enum(REFLECTS).describe("Dominant tone: ash (grey/silver), beige (soft neutral-cool), neutral, golden, copper, red"),
    undertone: z.enum(["cool", "neutral", "warm"]),
    dimension: z.enum(DIMENSIONS).describe("solid colour, highlighted, balayage (soft painted lightening) or ombre (dark roots to light ends)"),
    texture: z.enum(["straight", "wavy", "curly", "coily"]),
    thickness: z.enum(["fine", "medium", "thick"]).describe("Overall density of the hair, judged from the size of the ponytail or bulk of hair"),
    currentLength: z.enum(["short", "shoulder", "mid-back", "long"]),
    tiedInPonytail: z.boolean(),
    ponytailHeight: z.enum(["low", "mid", "high", "none"]),
  }),
  colourConfidence: z
    .number()
    .min(0)
    .max(100)
    .describe("How reliably the true colour can be read from these photos, given lighting, filters and focus"),
});

export type Analysis = z.infer<typeof analysisSchema>;
export type Hair = Analysis["hair"];

export const canProceed = (a: Analysis) => a.photoCheck.backUsable && a.photoCheck.hairVisible;

export type Look = {
  id: "match" | "length" | "style";
  title: string;
  why: string;
  size: SizeId;
  shade: ShadeCode;
  inches: number;
  style: StyleId;
};

const styleFor = (t: Hair["texture"]): StyleId => (t === "straight" ? "sleek" : t === "wavy" ? "waves" : "curls");
const altStyle: Record<StyleId, StyleId> = { sleek: "waves", waves: "sleek", curls: "waves" };

type Opts = {
  size: SizeId;
  baseInches: number;
  // Lengths actually on sale for a size in the matched shade.
  lengthsFor: (size: SizeId) => number[];
};

// Three looks: best match, a longer length, a different finish. Deterministic: the settings
// and stock decide what is recommended, never the image model.
export function buildLooks(hair: Hair, match: ShadeMatch, opts: Opts): Look[] {
  const shade = match.primary;
  const style = styleFor(hair.texture);
  let size = opts.size;
  let lengths = opts.lengthsFor(size);
  if (!lengths.length) {
    // Matched shade not sold in this size: fall back to the nearest size that has it.
    const order = SIZES.map((s) => s.id);
    const i = order.indexOf(size);
    const near = [...order].sort((a, b) => Math.abs(order.indexOf(a) - i) - Math.abs(order.indexOf(b) - i));
    size = near.find((s) => opts.lengthsFor(s).length) ?? size;
    lengths = opts.lengthsFor(size);
  }
  lengths = lengths.length ? [...lengths].sort((a, b) => a - b) : [opts.baseInches];

  let base = [...lengths].reverse().find((l) => l <= opts.baseInches) ?? lengths[0];
  let longer = lengths.find((l) => l > base);
  let longerSize: SizeId = size;
  if (longer === undefined) {
    if (lengths.length > 1) {
      longer = base;
      base = lengths[lengths.length - 2];
    } else {
      // One-length sizes (Lite, Petite): show the next size up that comes longer.
      const order = SIZES.map((s) => s.id);
      for (const s of order.slice(order.indexOf(size) + 1)) {
        const l = opts.lengthsFor(s).sort((a, b) => a - b).find((x) => x > base);
        if (l) {
          longerSize = s;
          longer = l;
          break;
        }
      }
      longer ??= base;
    }
  }

  return [
    { id: "match", title: "Your best match", why: "Matched to your shade, texture and thickness, so it blends straight out of the box.", size, shade, inches: base, style },
    {
      id: "length",
      title: longer > base ? "Go longer" : "Your best match, again",
      why: longer > base ? `Same blend with ${longer - base} more inches of length.` : "This size only comes in one length.",
      size: longerSize,
      shade,
      inches: longer,
      style,
    },
    { id: "style", title: "Try a new finish", why: "Your shade and length, styled differently for when you want a change.", size, shade, inches: base, style: altStyle[style] },
  ];
}
