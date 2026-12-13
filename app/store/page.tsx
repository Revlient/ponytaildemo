import Link from "next/link";
import { BRAND, SHADES, SIZES } from "@/config/settings";
import Header from "@/components/Header";
import { shadeGradient } from "@/lib/catalog";
import { showPlaceholderBadge } from "@/lib/site";

export const metadata = { title: `Shop · ${BRAND.name}` };

// Demo storefront: lists the six sizes from config/settings.ts. Each product links to its page,
// which has the "Try it on" button.
export default function Store() {
  return (
    <>
      <Header badge={showPlaceholderBadge()} />
      <main className="band">
        <div className="wrap">
          <div className="store-head">
            <h1 className="h1">Clip-in ponytails</h1>
            <p className="lede muted">Six volumes, {SHADES.length} shades. Not sure which is yours? Try any of them on with AI.</p>
          </div>
          <ul className="store-grid">
            {SIZES.map((s, i) => {
              const shade = SHADES[(i * 3) % SHADES.length];
              return (
                <li key={s.id} className="store-card">
                  <Link href={`/store/${s.handle}`} className="store-art" aria-label={s.name}>
                    <span className="strand" style={{ background: shadeGradient(shade), height: `${50 + s.grams / 3.2}%` }} />
                  </Link>
                  <div className="store-body">
                    <h2 className="store-name"><Link href={`/store/${s.handle}`}>{s.name}</Link></h2>
                    <p className="small muted">{s.grams} g · {s.blurb}</p>
                    <p className="small muted">{s.lengths.length > 1 ? `${s.lengths[0]}–${s.lengths[s.lengths.length - 1]}″` : `${s.lengths[0]}″`}</p>
                    <div className="store-actions">
                      <Link href={`/?product=${s.handle}#try`} className="btn btn-primary btn-small">Try it on</Link>
                      <Link href={`/store/${s.handle}`} className="btn btn-ghost btn-small">View</Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </main>
    </>
  );
}
