// Deterministic shade, size and length rules. Tune them in config/settings.ts (RULES).
import {
  REFLECTS, RULES, SHADES, SIZES,
  type Goal, type ShadeCode, type SizeId,
} from "@/config/settings";
import type { Hair } from "./looks";

export type ShadeScore = { code: ShadeCode; score: number };

export type ShadeMatch = {
  primary: ShadeCode;
  backup: ShadeCode;
  backupClose: boolean; // the two are close enough that we show the backup prominently
  confidence: number; // 0-100
  stylistCheck: boolean; // low confidence: suggest a stylist double-check
  reason: string; // customer-facing, plain text
  scores: ShadeScore[]; // all shades, best first (for the accuracy report)
};

const reflectPos = (r: string) => REFLECTS.indexOf(r as (typeof REFLECTS)[number]);

function score(hair: Pick<Hair, "level" | "reflect" | "dimension">, shade: (typeof SHADES)[number]) {
  const w = RULES.shade.weights;
  const levelDiff = shade.level - hair.level;
  let s = w.level * Math.abs(levelDiff);
  if (levelDiff > 0) s += RULES.shade.lighterPenalty * levelDiff; // lighter than the hair blends worse
  s += w.reflect * (Math.abs(reflectPos(shade.reflect) - reflectPos(hair.reflect)) / 2);
  const blended = (d: string) => d !== "solid";
  if (blended(shade.dimension) !== blended(hair.dimension)) s += w.dimension;
  for (const o of RULES.shade.overrides) if (o.prefer === shade.code && applies(o, hair)) s -= o.bonus;
  return Math.max(0, s);
}

type Override = (typeof RULES.shade.overrides)[number];
function applies(o: Override, hair: Pick<Hair, "level" | "reflect" | "dimension">) {
  if (o.when.dimension && !o.when.dimension.includes(hair.dimension)) return false;
  if (o.when.reflect && !o.when.reflect.includes(hair.reflect)) return false;
  if (o.when.level && (hair.level < o.when.level[0] || hair.level > o.when.level[1])) return false;
  return true;
}

const LEVEL_WORDS: [number, string][] = [
  [2, "black"], [3, "darkest brown"], [4, "dark brown"], [5, "medium brown"], [6, "light brown"],
  [7, "dark blonde"], [8, "medium blonde"], [9, "light blonde"], [11, "very light blonde"],
];
const DIM_WORDS: Record<string, string> = { highlighted: " and highlights", balayage: " and a balayage blend", ombre: " and an ombré fade" };
const levelWords = (l: number) => LEVEL_WORDS.find(([max]) => l < max)?.[1] ?? "blonde";

export function matchShade(hair: Pick<Hair, "level" | "reflect" | "dimension">, colourConfidence: number): ShadeMatch {
  const scores = SHADES.map((s) => ({ code: s.code as ShadeCode, score: Math.round(score(hair, s) * 100) / 100 })).sort(
    (a, b) => a.score - b.score || (SHADES.find((s) => s.code === a.code)!.level - SHADES.find((s) => s.code === b.code)!.level),
  );
  const [best, second] = scores;
  const backupClose = second.score - best.score <= RULES.shade.closeGap;
  const fit = Math.min(1, Math.max(0.35, 1 - best.score / 2.5));
  const confidence = Math.round(Math.max(0, Math.min(100, colourConfidence)) * fit * (backupClose ? 0.92 : 1));
  const shade = SHADES.find((s) => s.code === best.code)!;
  const rule = RULES.shade.overrides.find((o) => o.prefer === best.code && applies(o, hair));
  const tone = hair.reflect === "neutral" ? "neutral" : hair.reflect;
  const reason =
    `Your lengths read as ${levelWords(hair.level)} with ${tone} tones${DIM_WORDS[hair.dimension] ?? ""}. ` +
    (rule ? rule.why : `${shade.name} is the closest blend in the range.`);
  return {
    primary: best.code,
    backup: second.code,
    backupClose,
    confidence,
    stylistCheck: confidence < RULES.shade.stylistCheckBelow,
    reason,
    scores,
  };
}

export function pickSize(hair: Pick<Hair, "thickness">, goal: Goal, preselected?: SizeId): SizeId {
  if (preselected) return preselected;
  const order = SIZES.map((s) => s.id) as SizeId[];
  const base = order.indexOf(RULES.size.byThickness[hair.thickness]);
  const step = goal === "glam" ? RULES.size.glamStepUp : 0;
  return order[Math.min(order.length - 1, base + step)];
}

export const baseLength = (goal: Goal) => RULES.length.byGoal[goal];
