import { BRAND, SHADES, SIZES } from "@/config/settings";
import Analytics from "@/components/Analytics";
import Header from "@/components/Header";
import TryOn from "@/components/TryOn";
import Link from "next/link";
import { productFromHandle, sizeById } from "@/lib/catalog";
import { leadCaptureOn, showPlaceholderBadge, whatsappNumber } from "@/lib/site";

export const dynamic = "force-dynamic";

const FAQ = [
  { q: "How accurate is the shade match?", a: "We read the colour of your mid-lengths and ends and match it against our shade chart using our stylists' rules. Daylight photos without filters give the closest match. When two shades are close we show both, and a stylist can double-check before you order." },
  { q: "What happens to my photos?", a: "They're used only to create your previews during this visit, then discarded. We never store them or add them to an account." },
  { q: "Which photos work best?", a: "For the back photo, tie your hair where you'd wear the ponytail and keep your head and shoulders in frame. For the close-up, stand near a window and focus on your lengths, not the roots." },
  { q: "Is the preview exactly what arrives?", a: "It's a realistic guide to shade, length and volume. Screens and lighting vary, so ask a stylist if you'd like a second opinion." },
];

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const handle = Array.isArray(sp.product) ? sp.product[0] : sp.product;
  // From a product page's "Try it on" button: preselect that product.
  const preselect = productFromHandle(handle);
  const size = preselect.size ? sizeById(preselect.size) : undefined;
  return (
    <>
      <Analytics />
      <Header badge={showPlaceholderBadge()} />
      <main id="top">
        <section className="band intro">
          <div className="wrap">
            {handle && <Link href={size ? `/store/${size.handle}` : "/store"} className="small muted">← Back to {size?.name ?? "the shop"}</Link>}
            <h1 className="h1">{size ? `Try ${size.name} on` : "Find your ponytail match"}</h1>
            <p className="lede muted">Two photos, about 30 seconds. We match your shade from {SHADES.length} shades and {SIZES.length} sizes, then style three ponytails on your own hair.</p>
          </div>
        </section>
        <section id="try" className="band band-tint" aria-label="AI try-on">
          <div className="wrap">
            <TryOn embedded={false} parentOrigin={null} preselect={preselect} whatsapp={whatsappNumber()} leadCapture={leadCaptureOn()} />
          </div>
        </section>
        <section className="band" aria-labelledby="faq-h">
          <div className="wrap faq-wrap">
            <h2 id="faq-h" className="h2">Questions</h2>
            <div className="faq">
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="wrap footer-inner">
          <strong className="wordmark-foot">{BRAND.name}</strong>
          <p className="small">Try-on by <a href={BRAND.provider.url}>{BRAND.provider.name}</a></p>
        </div>
      </footer>
    </>
  );
}
