"use client";

import { useState } from "react";
import { BRAND } from "@/lib/catalog";
import { useCart } from "./Cart";

const NAV = [
  { href: "#try", label: "AI try-on" },
  { href: "#shop", label: "Ponytails" },
  { href: "#shades", label: "Shades" },
  { href: "#faq", label: "FAQ" },
];

export default function Header() {
  const { count, setOpen } = useCart();
  const [menu, setMenu] = useState(false);
  return (
    <header className="site-header">
      <div className="demo-strip">Demo storefront · sample brand and catalogue · built by {BRAND.builtBy}</div>
      <div className="nav-row">
        <a href="#top" className="wordmark" aria-label={`${BRAND.name} home`}>
          <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
            <path d="M14 3c-3 0-5 2.2-5 5 0 2 1.2 3.3 2.6 4.2C9.8 15 9 18.6 10.4 22c.8 1.9 2.3 3 3.6 3s2.8-1.1 3.6-3c1.4-3.4.6-7-1.2-9.8C17.8 11.3 19 10 19 8c0-2.8-2-5-5-5z" fill="currentColor" />
            <rect x="9.5" y="10.2" width="9" height="2.8" rx="1.4" fill="var(--ribbon)" />
          </svg>
          <span>{BRAND.name}</span>
        </a>
        <nav className={`nav ${menu ? "is-open" : ""}`} aria-label="Main">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setMenu(false)}>{n.label}</a>
          ))}
        </nav>
        <div className="nav-actions">
          <a href="#try" className="btn btn-small btn-primary hide-sm">Try it on</a>
          <button className="icon-btn bag-btn" onClick={() => setOpen(true)} aria-label={`Open bag, ${count} items`}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M5 8h14l-1.2 12H6.2L5 8z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
              <path d="M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" strokeWidth="1.7" />
            </svg>
            {count > 0 && <span className="bag-count">{count}</span>}
          </button>
          <button className="icon-btn menu-btn" onClick={() => setMenu((m) => !m)} aria-label="Menu" aria-expanded={menu}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d={menu ? "M6 6l12 12M18 6L6 18" : "M4 8h16M4 16h16"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
