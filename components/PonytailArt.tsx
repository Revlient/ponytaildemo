import { useId } from "react";
import type { Shade, Texture } from "@/lib/catalog";

type Pt = [number, number];

// Catmull-Rom through points -> smooth cubic Bézier path
function smooth(points: Pt[], closed = false) {
  const p = closed ? [points[points.length - 1], ...points, points[0], points[1]] : [points[0], ...points, points[points.length - 1]];
  let d = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [x0, y0] = p[i - 1];
    const [x1, y1] = p[i];
    const [x2, y2] = p[i + 1];
    const [x3, y3] = p[i + 2];
    const c1x = x1 + (x2 - x0) / 6;
    const c1y = y1 + (y2 - y0) / 6;
    const c2x = x2 - (x3 - x1) / 6;
    const c2y = y2 - (y3 - y1) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return closed ? d + "Z" : d;
}

function geometry(texture: Texture, inches: number) {
  const top = 50;
  const end = 250 + ((inches - 18) / 8) * 140;
  const N = 28;
  const center = (t: number) =>
    texture === "sleek" ? 100 + 12 * Math.sin(t * Math.PI * 0.85) : texture === "wave" ? 100 + 15 * Math.sin(t * Math.PI * 3.1) : 100 + 9 * Math.sin(t * Math.PI * 2.2);
  const width = (t: number) =>
    t < 0.26 ? 32 + 74 * Math.sin((t / 0.26) * (Math.PI / 2)) : 106 * (1 - Math.pow((t - 0.26) / 0.74, 1.35)) + 9;
  const bump = (t: number, side: number) =>
    texture === "curl" ? 6 * Math.abs(Math.sin(t * Math.PI * 9 + side)) * Math.min(1, t * 4) : texture === "wave" ? 2.5 * Math.sin(t * Math.PI * 6 + side) : 0;

  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const y = top + t * (end - top);
    const c = center(t);
    const w = width(t);
    left.push([c - w / 2 - bump(t, 0), y]);
    right.push([c + w / 2 + bump(t, 1.3), y]);
  }
  const tip: Pt = [center(1) + 4, end + 10];
  const outline = smooth([...left, tip, ...right.reverse()], true);

  const strands = [-0.38, -0.27, -0.16, -0.05, 0.06, 0.17, 0.28, 0.37].map((k, j) => {
    const pts: Pt[] = [];
    for (let i = 1; i <= N - 2; i++) {
      const t = i / N;
      const y = top + t * (end - top);
      const wiggle = texture === "curl" ? 4 * Math.sin(t * Math.PI * 9 + j) : texture === "wave" ? 2 * Math.sin(t * Math.PI * 6 + j) : 0;
      pts.push([center(t) + k * width(t) + wiggle, y]);
    }
    return smooth(pts);
  });
  return { outline, strands, end };
}

export default function PonytailArt({
  shade,
  texture = "sleek",
  inches = 22,
  className,
  title,
  box,
}: {
  shade: Shade;
  texture?: Texture;
  inches?: number;
  className?: string;
  title?: string;
  box?: { x: number; y: number; width: number; height: number };
}) {
  const id = useId().replace(/:/g, "");
  const { outline, strands, end } = geometry(texture, inches);
  return (
    <svg viewBox="0 0 200 410" className={className} role="img" aria-label={title ?? `${shade.name} ponytail`} {...box}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shade.stops[0]} />
          <stop offset="0.45" stopColor={shade.stops[1]} />
          <stop offset="1" stopColor={shade.stops[2]} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0.15" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.58" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="104" cy={Math.min(402, end + 18)} rx="50" ry="6" fill="#000" opacity="0.08" />
      <path d="M72,52 C74,18 126,18 128,52 Z" fill={shade.stops[0]} />
      <path d={outline} fill={`url(#g${id})`} />
      <path d={outline} fill={`url(#s${id})`} />
      {strands.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={shade.stops[2]} strokeOpacity={0.45} strokeWidth={1.2} strokeLinecap="round" />
      ))}
      <rect x="70" y="42" width="60" height="14" rx="7" fill="var(--ribbon)" />
      <rect x="70" y="42" width="60" height="5" rx="2.5" fill="#fff" opacity="0.25" />
    </svg>
  );
}
