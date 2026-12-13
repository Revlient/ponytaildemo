import Link from "next/link";
import { BRAND } from "@/config/settings";

export default function Header({ badge }: { badge: boolean }) {
  return (
    <header className="site-header">
      {badge && BRAND.placeholder && <div className="placeholder-strip">Demo · placeholder branding until {BRAND.name} sends logo, colours and shade chart</div>}
      <div className="nav-row">
        <Link href="/store" className="wordmark" aria-label={`${BRAND.name} shop`}>
          {BRAND.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={BRAND.logo.src} width={BRAND.logo.width} height={BRAND.logo.height} alt={BRAND.logo.alt} />
          ) : (
            <span>{BRAND.name}</span>
          )}
        </Link>
        <nav className="nav-links" aria-label="Main">
          <Link href="/store">Shop</Link>
          <Link href="/#try" className="btn btn-small btn-primary">Try it on</Link>
        </nav>
      </div>
    </header>
  );
}
