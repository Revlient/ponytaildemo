import { BRAND, SHADES, shadeGradient } from "@/lib/catalog";
import { CartProvider } from "@/components/Cart";
import Header from "@/components/Header";
import HeroArt from "@/components/HeroArt";
import TryOn from "@/components/TryOn";
import Shop from "@/components/Shop";

const STEPS = [
  {
    t: "Snap two photos",
    d: "The back of your head with your hair tied, and a close-up of your lengths in daylight.",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="12" width="36" height="28" rx="6" fill="none" stroke="currentColor" strokeWidth="2.4" /><circle cx="24" cy="26" r="8" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M17 12l3-5h8l3 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" /></svg>
    ),
  },
  {
    t: "AI reads your hair",
    d: "It judges colour from your mid-lengths and ends, plus texture and thickness, then picks from all 12 shades.",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true">{[0, 1, 2, 3].map((i) => <rect key={i} x={8 + i * 9} y={10 + (i % 2) * 4} width="6" height={28 - (i % 2) * 4} rx="3" fill="currentColor" opacity={0.35 + i * 0.2} />)}<circle cx="38" cy="10" r="4" fill="var(--ribbon)" /></svg>
    ),
  },
  {
    t: "See three looks on you",
    d: "Your best match, a longer option and a new texture, styled on your own photo. Drag to compare, then add to bag.",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="8" width="36" height="32" rx="6" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M24 8v32" stroke="currentColor" strokeWidth="2.4" /><circle cx="24" cy="24" r="5" fill="var(--ribbon)" /></svg>
    ),
  },
];

const FAQ = [
  {
    q: "How accurate is the shade match?",
    a: "The AI compares the colour of your mid-lengths and ends against every shade in the range. Daylight photos without filters give the closest match. If it's torn between two shades it shows both, and you can restyle any look in the other one.",
  },
  {
    q: "What happens to my photos?",
    a: "They're used only to create your previews during this visit. They aren't saved to an account or a gallery, and they're cleared when you leave the page.",
  },
  {
    q: "Which photos work best?",
    a: "For the back photo, tie your hair where you'd wear the ponytail and keep your head and shoulders in frame. For the close-up, stand near a window and focus on the lengths rather than the roots.",
  },
  {
    q: "Is the preview exactly what arrives?",
    a: "It's a realistic guide to shade, length and volume. Screens and lighting vary, so the brand's stylists can double-check your match before you order.",
  },
];

export default function Page() {
  return (
    <CartProvider>
      <Header />
      <main id="top">
        <section className="hero band band-deep">
          <div className="hero-inner">
            <div className="hero-copy">
              <h1>See the ponytail on you before it&apos;s in your bag.</h1>
              <p className="lede">
                Upload two photos. Our AI reads your shade and texture, then styles three clip-in ponytails on your own hair.
              </p>
              <div className="hero-ctas">
                <a href="#try" className="btn btn-primary btn-lg">Try it on, free</a>
                <a href="#shop" className="btn btn-outline-light btn-lg">Shop ponytails</a>
              </div>
              <p className="hero-note">About 30 seconds · 12 shades · photos aren&apos;t saved</p>
            </div>
            <HeroArt />
          </div>
        </section>

        <section className="band how" aria-labelledby="how-h">
          <div className="wrap">
            <h2 id="how-h" className="h2">A fitting room for your ponytail</h2>
            <ol className="how-grid">
              {STEPS.map((s, i) => (
                <li key={s.t} className="how-card">
                  <span className="how-icon">{s.icon}</span>
                  <span className="how-n">Step {i + 1}</span>
                  <h3>{s.t}</h3>
                  <p className="muted">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="try" className="band band-tint" aria-labelledby="try-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="try-h" className="h2">Your AI ponytail fitting</h2>
              <p className="muted">Two photos in, three ponytails out, each one matched to your hair and ready to add to your bag.</p>
            </div>
            <TryOn />
          </div>
        </section>

        <section id="shop" className="band" aria-labelledby="shop-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="shop-h" className="h2">The ponytails</h2>
              <p className="muted">Three finishes, three lengths, every shade. Sample catalogue for this demo.</p>
            </div>
            <Shop />
          </div>
        </section>

        <section id="shades" className="band band-deep" aria-labelledby="shades-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="shades-h" className="h2">Twelve shades, one of them is yours</h2>
              <p>Not sure which? The try-on picks it for you from your photos.</p>
            </div>
            <ul className="shade-grid">
              {SHADES.map((s) => (
                <li key={s.code} className="shade-tile">
                  <span className="shade-strand" style={{ background: shadeGradient(s) }} />
                  <span className="shade-code">{s.label}</span>
                  <strong>{s.name}</strong>
                  <span className="shade-fam">{s.family}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="faq" className="band" aria-labelledby="faq-h">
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
          <div>
            <strong className="wordmark-foot">{BRAND.name}</strong>
            <p className="small">{BRAND.tagline}. Sample brand, catalogue and prices for a client demo.</p>
          </div>
          <p className="small">
            Demo designed and built by <a href="https://revlient.com">{BRAND.builtBy}</a>
          </p>
        </div>
      </footer>
    </CartProvider>
  );
}
