import { BRAND } from "@/config/settings";
import { storeUrl } from "@/lib/shopify";

export default function Header({ badge }: { badge: boolean }) {
  const store = storeUrl();
  return (
    <header className="site-header">
      {badge && BRAND.placeholder && <div className="placeholder-strip">Placeholder branding: logo, colours and shade chart pending from {BRAND.name}</div>}
      <div className="nav-row">
        <a href={store ?? "#top"} className="wordmark" aria-label={`${BRAND.name} home`}>
          {BRAND.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={BRAND.logo.src} width={BRAND.logo.width} height={BRAND.logo.height} alt={BRAND.logo.alt} />
          ) : (
            <span>{BRAND.name}</span>
          )}
        </a>
        {store && <a href={store} className="btn btn-small btn-ghost">Shop ponytails</a>}
      </div>
    </header>
  );
}
