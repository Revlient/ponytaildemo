// Accuracy tuning: run the real pipeline over a folder of test photos and write a report.
//
//   npm run accuracy -- <folder> [--images] [--out accuracy-reports/<name>] [--goal everyday|glam|long]
//
// Folder layout, one sub-folder per test customer:
//   <folder>/<case>/back.jpg       back of head (jpg/png/webp)
//   <folder>/<case>/closeup.jpg    hair close-up
//   <folder>/<case>/expected.txt   optional: the shade code a stylist would pick (e.g. "1B")
//
// Without --images it runs analysis + shade matching only (~US$0.01 a case).
// With --images it also renders the three looks (~US$0.22 a case) and saves them.
// Needs AI Gateway auth (AI_GATEWAY_API_KEY in .env.local). Ignores the spend cap; logs cost.
// Reports contain test photos: they are written under accuracy-reports/, which git ignores.
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { COSTS, SIZES } from "@/config/settings";
import { shadeByCode, sizeById } from "@/lib/catalog";
import { buildLooks, canProceed, GOAL_IDS, type Goal } from "@/lib/looks";
import { baseLength, matchShade, pickSize } from "@/lib/match";
import { analyzePhotos, buildImagePrompt, loadReference, nearestRatio, renderLook, type Photo } from "@/lib/pipeline";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const dir = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--out") && !args[i - 1]?.startsWith("--goal"));
if (!dir) {
  console.error("Usage: npm run accuracy -- <folder> [--images] [--out <dir>] [--goal everyday|glam|long]");
  process.exit(1);
}
const goal: Goal = GOAL_IDS.includes(opt("goal") as Goal) ? (opt("goal") as Goal) : "everyday";
const out = path.resolve(opt("out") ?? path.join("accuracy-reports", new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)));
const withImages = flag("images");

const EXT = [".jpg", ".jpeg", ".png", ".webp"];
const typeOf = (f: string) => (f.endsWith(".png") ? "image/png" : f.endsWith(".webp") ? "image/webp" : "image/jpeg");

async function findPhoto(caseDir: string, name: string) {
  const files = await readdir(caseDir);
  const f = files.find((x) => x.toLowerCase().startsWith(name) && EXT.includes(path.extname(x).toLowerCase()));
  return f ? path.join(caseDir, f) : null;
}

type Row = {
  case: string;
  expected: string | null;
  primary?: string;
  backup?: string;
  backupClose?: boolean;
  confidence?: number;
  hit?: boolean | null;
  inTop2?: boolean | null;
  level?: number;
  reflect?: string;
  dimension?: string;
  texture?: string;
  thickness?: string;
  colourConfidence?: number;
  lighting?: string;
  issues?: string[];
  retake?: boolean;
  error?: string;
  photos: { back: string; closeup: string };
  looks: { title: string; label: string; image?: string; error?: string }[];
  costUsd: number;
};

async function main() {
  const cases = (await readdir(dir!, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  if (!cases.length) throw new Error(`No case folders in ${dir}`);
  await mkdir(path.join(out, "img"), { recursive: true });
  console.log(`${cases.length} cases → ${out}${withImages ? " (with images)" : ""}`);

  const rows: Row[] = [];
  for (const name of cases) {
    const caseDir = path.join(dir!, name);
    const backPath = await findPhoto(caseDir, "back");
    const closePath = await findPhoto(caseDir, "close");
    const expected = (await readFile(path.join(caseDir, "expected.txt"), "utf8").catch(() => "")).trim() || null;
    if (!backPath || !closePath) {
      console.warn(`skip ${name}: needs back.* and closeup.*`);
      continue;
    }
    const safe = name.replace(/[^\w-]/g, "_");
    const backOut = `img/${safe}-back${path.extname(backPath)}`;
    const closeOut = `img/${safe}-closeup${path.extname(closePath)}`;
    await copyFile(backPath, path.join(out, backOut));
    await copyFile(closePath, path.join(out, closeOut));
    const row: Row = { case: name, expected, photos: { back: backOut, closeup: closeOut }, looks: [], costUsd: 0 };
    rows.push(row);

    const back: Photo = { bytes: await readFile(backPath), mediaType: typeOf(backPath) };
    const closeup: Photo = { bytes: await readFile(closePath), mediaType: typeOf(closePath) };
    try {
      const { analysis } = await analyzePhotos(back, closeup, goal);
      row.costUsd += COSTS.analysisUsd;
      const h = analysis.hair;
      Object.assign(row, {
        level: h.level, reflect: h.reflect, dimension: h.dimension, texture: h.texture, thickness: h.thickness,
        colourConfidence: analysis.colourConfidence, lighting: analysis.photoCheck.lighting, issues: analysis.photoCheck.issues,
      });
      if (!canProceed(analysis)) {
        row.retake = true;
        console.log(`${name}: retake (${analysis.photoCheck.issues.join("; ")})`);
        continue;
      }
      const m = matchShade(h, analysis.colourConfidence);
      Object.assign(row, {
        primary: m.primary, backup: m.backup, backupClose: m.backupClose, confidence: m.confidence,
        hit: expected ? m.primary === expected : null,
        inTop2: expected ? m.primary === expected || m.backup === expected : null,
      });
      console.log(`${name}: ${m.primary} (backup ${m.backup}${m.backupClose ? ", close" : ""}) ${m.confidence}%${expected ? `, expected ${expected} ${row.hit ? "✓" : "✗"}` : ""}`);

      if (withImages) {
        const looks = buildLooks(h, m, {
          size: pickSize(h, goal),
          baseInches: baseLength(goal),
          lengthsFor: (id) => [...(sizeById(id)?.lengths ?? [])],
        });
        const dims = imageSize(back.bytes);
        for (const look of looks) {
          const size = SIZES.find((s) => s.id === look.size)!;
          const shade = shadeByCode(look.shade)!;
          const reference = await loadReference("referenceImage" in shade ? (shade.referenceImage as string) : undefined);
          const prompt = buildImagePrompt({
            size, shade, inches: look.inches, styleId: look.style, hasReference: !!reference,
            placement: { tied: h.tiedInPonytail, height: h.ponytailHeight },
          });
          const r = await renderLook({ back, closeup, reference, prompt, aspectRatio: dims ? nearestRatio(dims.w / dims.h) : "3:4" });
          const label = `${size.name} · ${look.inches}″ · ${look.style}`;
          if (r.ok) {
            row.costUsd += COSTS.imageUsd;
            const [, mime, b64] = /^data:image\/(\w+);base64,(.+)$/.exec(r.image) ?? [];
            const file = `img/${safe}-${look.id}.${mime === "jpeg" ? "jpg" : mime || "png"}`;
            await writeFile(path.join(out, file), Buffer.from(b64 ?? "", "base64"));
            row.looks.push({ title: look.title, label, image: file });
          } else {
            row.looks.push({ title: look.title, label, error: String((r.error as Error)?.message ?? r.error).slice(0, 200) });
          }
        }
      }
    } catch (e) {
      row.error = e instanceof Error ? e.message : String(e);
      console.error(`${name}: ${row.error}`);
    }
  }

  const labelled = rows.filter((r) => r.hit != null);
  const summary = {
    at: new Date().toISOString(),
    goal,
    cases: rows.length,
    retakes: rows.filter((r) => r.retake).length,
    errors: rows.filter((r) => r.error).length,
    labelled: labelled.length,
    exact: labelled.filter((r) => r.hit).length,
    top2: labelled.filter((r) => r.inTop2).length,
    estCostUsd: Math.round(rows.reduce((n, r) => n + r.costUsd, 0) * 100) / 100,
  };
  await writeFile(path.join(out, "report.json"), JSON.stringify({ summary, rows }, null, 2));
  await writeFile(path.join(out, "index.html"), html(summary, rows));
  console.log(`\nExact ${summary.exact}/${summary.labelled}, top-2 ${summary.top2}/${summary.labelled}, retakes ${summary.retakes}, est. US$${summary.estCostUsd}`);
  console.log(`Report: ${path.join(out, "index.html")}`);
}

// Width/height from JPEG/PNG headers, enough to pick an aspect ratio.
function imageSize(b: Uint8Array): { w: number; h: number } | null {
  if (b[0] === 0x89 && b[1] === 0x50) return { w: (b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19], h: (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23] };
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    const len = (b[i + 2] << 8) | b[i + 3];
    if (marker >= 0xc0 && marker <= 0xc3) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
    i += 2 + len;
  }
  return null;
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function html(s: Record<string, unknown>, rows: Row[]) {
  const name = (c?: string) => (c ? `${esc(c)} ${esc(shadeByCode(c)?.name ?? "")}` : "");
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Try-on accuracy report</title>
<style>body{font:14px/1.45 system-ui,sans-serif;margin:24px;color:#1d1a19}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:8px;vertical-align:top;text-align:left}img{width:120px;border-radius:6px;display:block}.ok{color:#1f6b3a;font-weight:700}.bad{color:#a11;font-weight:700}.looks{display:flex;gap:8px}.looks img{width:160px}small{color:#666}</style>
<h1>Try-on accuracy report</h1>
<p>${esc(s.at)} · goal ${esc(s.goal)} · ${esc(s.cases)} cases · exact ${esc(s.exact)}/${esc(s.labelled)} · top-2 ${esc(s.top2)}/${esc(s.labelled)} · retakes ${esc(s.retakes)} · errors ${esc(s.errors)} · est. US$${esc(s.estCostUsd)}</p>
<table><thead><tr><th>Case</th><th>Photos</th><th>Read</th><th>Match</th><th>Expected</th><th>Looks</th></tr></thead><tbody>
${rows.map((r) => `<tr>
<td><strong>${esc(r.case)}</strong>${r.error ? `<br><span class="bad">${esc(r.error)}</span>` : ""}</td>
<td><img src="${esc(r.photos.back)}" alt=""><img src="${esc(r.photos.closeup)}" alt=""></td>
<td>level ${esc(r.level)} · ${esc(r.reflect)} · ${esc(r.dimension)}<br>${esc(r.texture)} · ${esc(r.thickness)}<br><small>colour read ${esc(r.colourConfidence)}% · light ${esc(r.lighting)}</small>${r.issues?.length ? `<br><small>${esc(r.issues.join(" "))}</small>` : ""}</td>
<td>${r.retake ? "<span class=bad>retake</span>" : `${name(r.primary)}<br><small>backup ${name(r.backup)}${r.backupClose ? " (close)" : ""}<br>confidence ${esc(r.confidence)}%</small>`}</td>
<td>${r.expected ? `${name(r.expected)}<br>${r.hit ? "<span class=ok>exact</span>" : r.inTop2 ? "<span class=ok>backup</span>" : "<span class=bad>miss</span>"}` : "<small>none</small>"}</td>
<td><div class="looks">${r.looks.map((l) => `<div>${l.image ? `<img src="${esc(l.image)}" alt="">` : `<span class=bad>${esc(l.error)}</span>`}<small>${esc(l.title)}<br>${esc(l.label)}</small></div>`).join("")}</div></td>
</tr>`).join("\n")}
</tbody></table>`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
