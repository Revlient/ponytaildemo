import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND, SHADES, SIZES } from "@/config/settings";
import Header from "@/components/Header";
import { shadeGradient } from "@/lib/catalog";
import { showPlaceholderBadge } from "@/lib/site";

export function generateStaticParams() {
  return SIZES.map((s) => ({ handle: s.handle }));
}

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const size = SIZES.find((s) => s.handle === handle);
  return { title: size ? `${size.name} · ${BRAND.name}` : BRAND.name };
}

// Demo product page. "Try it on" redirects to the try-on page with this product preselected.
export default async function Product({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const size = SIZES.find((s) => s.handle === handle);
  if (!size) notFound();
  const tryOn = `/?product=${size.handle}#try`;
  const storeDomain = (process.env.SHOPIFY_STORE_DOMAIN || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return (
    <>
      <Header badge={showPlaceholderBadge()} />
      <main className="band">
        <div className="wrap product-page">
          <div className="product-art" aria-hidden="true">
            {SHADES.slice(0, 5).map((s, i) => (
              <span key={s.code} className="strand" style={{ background: shadeGradient(s), height: `${62 + size.grams / 5 - i * 4}%` }} />
            ))}
          </div>
          <div className="product-info">
            <Link href="/store" className="small muted">← All ponytails</Link>
            <h1 className="h1">{size.name}</h1>
            <p className="lede muted">{size.grams} g · {size.blurb}. A clip-in ponytail that wraps around your own, matched to your shade.</p>

            <div className="tryon-cta-card">
              <strong>Not sure which shade?</strong>
              <p className="small muted">Upload a photo of the back of your head and a close-up of your hair. Our AI matches your shade and shows {size.name} on you.</p>
              <Link href={tryOn} className="btn btn-primary btn-lg btn-block">Try it on with AI</Link>
            </div>

            <div className="opt">
              <span className="small"><strong>{SHADES.length} shades</strong></span>
              <ul className="swatch-row" aria-label="Shades">
                {SHADES.map((s) => (
                  <li key={s.code} className="swatch" title={`${s.name} (${s.code})`} style={{ background: shadeGradient(s) }} />
                ))}
              </ul>
            </div>
            <div className="opt">
              <span className="small"><strong>Lengths</strong></span>
              <p className="small muted">{size.lengths.map((l) => `${l}″`).join(" · ")}</p>
            </div>
            {storeDomain && (
              <a href={`https://${storeDomain}/products/${size.handle}`} className="btn btn-ghost btn-block" target="_blank" rel="noopener noreferrer">
                View on {BRAND.name} store
              </a>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
