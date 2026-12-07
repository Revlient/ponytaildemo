"use client";

import { useState } from "react";
import { formatPrice, PRODUCTS, SHADES, shadeByCode, shadeGradient, type Product, type ShadeCode } from "@/lib/catalog";
import { useCart } from "./Cart";
import PonytailArt from "./PonytailArt";

export default function Shop() {
  return (
    <div className="shop-grid">
      {PRODUCTS.map((p, i) => (
        <ProductCard key={p.id} p={p} initialShade={(["4", "B4-27", "1B"] as ShadeCode[])[i] ?? "4"} />
      ))}
    </div>
  );
}

function ProductCard({ p, initialShade }: { p: Product; initialShade: ShadeCode }) {
  const { add } = useCart();
  const [shade, setShade] = useState<ShadeCode>(initialShade);
  const [inches, setInches] = useState<number>(22);
  const s = shadeByCode(shade)!;
  const len = p.lengths.find((l) => l.inches === inches)!;
  return (
    <article className="product">
      <div className="product-stage">
        <PonytailArt shade={s} texture={p.id} inches={inches} className="product-art" />
        <span className="product-tag">{p.short}</span>
      </div>
      <div className="product-body">
        <div className="product-title">
          <h3>{p.name}</h3>
          <span className="price">{formatPrice(len.price)}</span>
        </div>
        <p className="muted">{p.blurb}</p>
        <div className="opt">
          <span className="opt-label">Shade · <strong>{s.label} {s.name}</strong></span>
          <div className="swatch-row" role="radiogroup" aria-label="Shade">
            {SHADES.map((x) => (
              <button
                key={x.code}
                role="radio"
                aria-checked={x.code === shade}
                aria-label={`${x.label} ${x.name}`}
                title={`${x.label} ${x.name}`}
                className={`swatch-btn ${x.code === shade ? "is-on" : ""}`}
                style={{ background: shadeGradient(x) }}
                onClick={() => setShade(x.code)}
              />
            ))}
          </div>
        </div>
        <div className="opt">
          <span className="opt-label">Length · <strong>{inches}″</strong> <span className="muted">({len.grams} g)</span></span>
          <div className="seg" role="radiogroup" aria-label="Length">
            {p.lengths.map((l) => (
              <button key={l.inches} role="radio" aria-checked={l.inches === inches} className={l.inches === inches ? "is-on" : ""} onClick={() => setInches(l.inches)}>
                {l.inches}″
              </button>
            ))}
          </div>
        </div>
        <div className="product-actions">
          <button className="btn btn-primary" onClick={() => add({ product: p.id, shade, inches })}>Add to bag</button>
          <a href="#try" className="btn btn-ghost">See it on me</a>
        </div>
      </div>
    </article>
  );
}
