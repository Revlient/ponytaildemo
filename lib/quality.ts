// In-browser photo quality check: runs before anything is uploaded, costs nothing.
// Sharpness = variance of the Laplacian; lighting = mean luminance and clipped pixels.
// Thresholds live in config/settings.ts (QUALITY). "Hair visible" is checked by the analysis.
import { QUALITY } from "@/config/settings";

export type CheckStatus = "ok" | "warn" | "block";
export type QualityCheck = { id: "size" | "sharp" | "light"; status: CheckStatus; label: string };
export type QualityResult = { status: CheckStatus; checks: QualityCheck[]; metrics: { blur: number; mean: number; clipped: number } };

const rank: Record<CheckStatus, number> = { ok: 0, warn: 1, block: 2 };

export async function checkQuality(dataUrl: string, width: number, height: number, kind: "back" | "closeup"): Promise<QualityResult> {
  const img = await load(dataUrl);
  // Close-ups: judge the middle, where the hair should be.
  const crop = kind === "closeup" ? 0.6 : 0.9;
  const sw = img.naturalWidth * crop;
  const sh = img.naturalHeight * crop;
  const scale = Math.min(1, 320 / Math.max(sw, sh));
  const w = Math.max(8, Math.round(sw * scale));
  const h = Math.max(8, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { status: "ok", checks: [], metrics: { blur: 0, mean: 0, clipped: 0 } };
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const gray = new Float32Array(w * h);
  let sum = 0;
  let clipped = 0;
  for (let i = 0; i < w * h; i++) {
    const y = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
    gray[i] = y;
    sum += y;
    if (y < 8 || y > 248) clipped++;
  }
  const mean = sum / (w * h);
  let lsum = 0;
  let lsq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
      lsum += lap;
      lsq += lap * lap;
      n++;
    }
  }
  const blur = n ? lsq / n - (lsum / n) ** 2 : 0;
  const clippedShare = clipped / (w * h);

  const checks: QualityCheck[] = [];
  const small = Math.min(width, height) < QUALITY.minSidePx;
  checks.push(small ? { id: "size", status: "block", label: "Photo is too small. Use your phone's main camera." } : { id: "size", status: "ok", label: "Big enough" });
  checks.push(
    blur < QUALITY.blurBlock
      ? { id: "sharp", status: "block", label: "Too blurry. Hold still and tap to focus on your hair." }
      : blur < QUALITY.blurWarn
        ? { id: "sharp", status: "warn", label: "A little soft. A sharper photo gives a closer match." }
        : { id: "sharp", status: "ok", label: "Nice and sharp" },
  );
  checks.push(
    mean < QUALITY.darkBlock
      ? { id: "light", status: "block", label: "Too dark. Move closer to a window or turn on a light." }
      : mean > QUALITY.brightBlock
        ? { id: "light", status: "block", label: "Too bright. Step out of direct sun or turn off the flash." }
        : mean < QUALITY.darkWarn || clippedShare > QUALITY.clippedWarn
          ? { id: "light", status: "warn", label: "Lighting is uneven. Daylight shows your true colour best." }
          : { id: "light", status: "ok", label: "Good light" },
  );
  const status = checks.reduce<CheckStatus>((s, c) => (rank[c.status] > rank[s] ? c.status : s), "ok");
  return { status, checks, metrics: { blur: Math.round(blur), mean: Math.round(mean), clipped: Math.round(clippedShare * 100) / 100 } };
}

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("That photo couldn't be read."));
    img.src = src;
  });
}
