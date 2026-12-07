import { shadeByCode, shadeGradient } from "@/lib/catalog";
import PonytailArt from "./PonytailArt";

// Illustrated "after" shot: back view, high ponytail, with the AI's match read-out floating beside it.
export default function HeroArt() {
  const shade = shadeByCode("B4-27")!;
  const head = shadeByCode("4")!;
  return (
    <div className="hero-art">
      <svg viewBox="0 0 520 600" className="hero-svg" role="img" aria-label="Illustration of a woman seen from behind wearing a long caramel balayage ponytail">
        <defs>
          <linearGradient id="arch" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--arch-a)" />
            <stop offset="1" stopColor="var(--arch-b)" />
          </linearGradient>
          <radialGradient id="hair" cx="0.45" cy="0.3" r="0.8">
            <stop offset="0" stopColor={head.stops[2]} />
            <stop offset="0.55" stopColor={head.stops[1]} />
            <stop offset="1" stopColor={head.stops[0]} />
          </radialGradient>
          <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4a2a3a" />
            <stop offset="1" stopColor="#24131c" />
          </linearGradient>
          <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b98466" />
            <stop offset="1" stopColor="#d6a688" />
          </linearGradient>
        </defs>
        <path d="M30,600 V260 A230,230 0 0 1 490,260 V600 Z" fill="url(#arch)" />
        {/* shoulders and back */}
        <path d="M58,600 C66,500 104,446 176,424 C208,414 222,392 226,360 L294,360 C298,392 312,414 344,424 C416,446 454,500 462,600 Z" fill="url(#cloth)" />
        <path d="M176,424 C208,414 222,392 226,360 L294,360 C298,392 312,414 344,424 C300,436 220,436 176,424 Z" fill="url(#skin)" />
        <path d="M226,300 L294,300 L296,372 C276,384 244,384 224,372 Z" fill="url(#skin)" />
        {/* ears */}
        <ellipse cx="166" cy="262" rx="12" ry="24" fill="#c08c6d" />
        <ellipse cx="354" cy="262" rx="12" ry="24" fill="#c08c6d" />
        {/* back of head */}
        <ellipse cx="260" cy="236" rx="96" ry="112" fill="url(#hair)" />
        <g fill="none" stroke={head.stops[2]} strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round">
          {[-70, -48, -26, -6, 14, 34, 56, 76].map((dx, i) => (
            <path key={i} d={`M${260 + dx * 1.05},${336 - Math.abs(dx) * 0.55} Q${260 + dx * 0.75},${250} 260,${160}`} />
          ))}
        </g>
        <PonytailArt shade={shade} texture="wave" inches={26} box={{ x: 145, y: 103, width: 230, height: 472 }} title="Caramel balayage body-wave ponytail" />
      </svg>
      <div className="chip chip-match">
        <span className="swatch swatch-lg" style={{ background: shadeGradient(shade) }} />
        <div>
          <small>Shade match</small>
          <strong>{shade.label} {shade.name}</strong>
        </div>
      </div>
      <div className="chip chip-looks">
        <span className="dot" />
        3 looks styled on your photo
      </div>
    </div>
  );
}
