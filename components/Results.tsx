"use client";

import { useState } from "react";
import {
  formatPrice, lengthsFor, priceFor, SHADES, shadeByCode, shadeGradient, sizeById, styleById,
  type Catalog, type ShadeCode,
} from "@/lib/catalog";
import type { Analysis, Look } from "@/lib/looks";
import type { ShadeMatch } from "@/lib/match";
import type { Captured } from "./Capture";
import BeforeAfter from "./BeforeAfter";

export type LookState = Look & { status: "loading" | "done" | "error"; image?: string; error?: string; started: number };

const pretty: Record<string, string> = {
  straight: "Straight", wavy: "Wavy", curly: "Curly", coily: "Coily",
  fine: "Fine", medium: "Medium", thick: "Thick",
  short: "Short", shoulder: "Shoulder length", "mid-back": "Mid-back", long: "Long",
  cool: "Cool", neutral: "Neutral", warm: "Warm",
};

export default function Results(p: {
  analysis: Analysis;
  match: ShadeMatch;
  looks: LookState[];
  back: Captured;
  closeup: Captured;
  catalog: Catalog | null;
  notice: string | null;
  preselectShade?: ShadeCode;
  onRetry: (l: LookState) => void;
  onShade: (l: LookState, s: ShadeCode) => void;
  onAdd: (l: LookState) => Promise<string | null>;
  onRestart: () => void;
  handoff: React.ReactNode;
}) {
  const s = shadeByCode(p.match.primary)!;
  const backup = shadeByCode(p.match.backup)!;
  const viewed = p.preselectShade && p.preselectShade !== p.match.primary ? shadeByCode(p.preselectShade) : undefined;
  const h = p.analysis.hair;
  const ratio = p.back.width / p.back.height;
  return (
    <div className="results">
      <aside className="profile">
        <div className="profile-photos">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.back.dataUrl} alt="Your back-of-head photo" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.closeup.dataUrl} alt="Your hair close-up" />
        </div>
        <p className="eyebrow-plain">Your shade match</p>
        <div className="match">
          <span className="swatch swatch-xl" style={{ background: shadeGradient(s) }} />
          <div>
            <strong className="match-name">{s.name}</strong>
            <span className="muted small">Shade {s.code} · {p.match.confidence}% confidence</span>
          </div>
        </div>
        <p className="profile-reason">{p.match.reason}</p>
        {p.match.backupClose && (
          <div className="alt">
            <span className="swatch" style={{ background: shadeGradient(backup) }} />
            <span className="small">Also close: <strong>{backup.name}</strong> ({backup.code}). Switch any look to compare.</span>
          </div>
        )}
        {viewed && (
          <p className="small muted">You were looking at {viewed.name}. Switch a look to it below to compare with your match.</p>
        )}
        {p.match.stylistCheck && (
          <p className="notice notice-warn">Your lighting made this one tricky to read. A stylist can double-check your shade before you order.</p>
        )}
        <dl className="facts">
          <div><dt>Your colour</dt><dd>{h.colorDescription}</dd></div>
          <div><dt>Texture</dt><dd>{pretty[h.texture]}</dd></div>
          <div><dt>Thickness</dt><dd>{pretty[h.thickness]}</dd></div>
          <div><dt>Length now</dt><dd>{pretty[h.currentLength]}</dd></div>
          <div><dt>Undertone</dt><dd>{pretty[h.undertone]}</dd></div>
        </dl>
        {p.handoff}
        <button className="btn btn-ghost btn-block" onClick={p.onRestart}>Start again with new photos</button>
      </aside>

      <div className="looks-col">
        {p.notice && <p className="notice notice-warn" role="status">{p.notice}</p>}
        <div className="looks">
          {p.looks.map((l) => (
            <LookCard key={l.id} look={l} before={p.back.dataUrl} ratio={ratio} catalog={p.catalog} onRetry={() => p.onRetry(l)} onShade={(x) => p.onShade(l, x)} onAdd={() => p.onAdd(l)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function LookCard({ look, before, ratio, catalog, onRetry, onShade, onAdd }: {
  look: LookState; before: string; ratio: number; catalog: Catalog | null;
  onRetry: () => void; onShade: (s: ShadeCode) => void; onAdd: () => Promise<string | null>;
}) {
  const [adding, setAdding] = useState(false);
  const [addMsg, setAddMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const size = sizeById(look.size)!;
  const s = shadeByCode(look.shade)!;
  const style = styleById(look.style)!;
  const price = priceFor(catalog, size, look.shade, look.inches);
  // Shades this size is sold in (all launch shades if Shopify isn't connected).
  const shades = SHADES.filter((x) => lengthsFor(catalog, size, x.code).length);
  const loading = look.status === "loading";

  async function add() {
    setAdding(true);
    setAddMsg(null);
    const err = await onAdd();
    setAdding(false);
    setAddMsg(err ? { ok: false, text: err } : { ok: true, text: "Added to your bag" });
  }

  return (
    <article className="look">
      <header className="look-head">
        <h3>{look.title}</h3>
        <p className="muted small">{look.why}</p>
      </header>
      <div className="look-media" style={{ aspectRatio: String(ratio) }}>
        {look.status === "done" && look.image ? (
          <BeforeAfter before={before} after={look.image} ratio={ratio} alt={`You wearing ${size.name} in ${s.name}, ${look.inches} inches, ${style.name.toLowerCase()}`} />
        ) : (
          <div className={`look-wait ${look.status === "error" ? "is-err" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={before} alt="" aria-hidden="true" />
            <div className="look-wait-inner" role="status">
              {loading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  <strong>Styling your ponytail</strong>
                  <span className="small">Usually 15–30 seconds</span>
                </>
              ) : (
                <>
                  <strong>This one didn&apos;t come out</strong>
                  <span className="small">{look.error}</span>
                  <button className="btn btn-small btn-primary" onClick={onRetry}>Try again</button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="look-body">
        <div className="look-prod">
          <span className="swatch" style={{ background: shadeGradient(s) }} />
          <div>
            <strong>{size.name} · {look.inches}″</strong>
            <span className="small muted">{s.name} ({s.code}) · {size.grams} g · {style.name}</span>
          </div>
          <span className="price">{price ? formatPrice(price.amount, price.currency) : <span className="small muted">Price in bag</span>}</span>
        </div>

        <fieldset className="shade-pick" disabled={loading}>
          <legend className="small muted">Shade · <strong>{s.name}</strong></legend>
          <div className="swatch-row">
            {shades.map((x) => (
              <button
                key={x.code}
                type="button"
                aria-pressed={x.code === look.shade}
                aria-label={`${x.name} (${x.code})`}
                title={`${x.name} (${x.code})`}
                className={`swatch-btn ${x.code === look.shade ? "is-on" : ""}`}
                style={{ background: shadeGradient(x) }}
                onClick={() => x.code !== look.shade && onShade(x.code)}
              />
            ))}
          </div>
        </fieldset>

        <div className="look-actions">
          <button className="btn btn-primary" onClick={add} disabled={adding}>{adding ? "Adding…" : "Add to bag"}</button>
          {look.status === "done" && look.image && (
            <a className="btn btn-ghost" href={look.image} download={`og-ponytail-${size.id}-${s.code}-${look.inches}in.png`}>Download</a>
          )}
        </div>
        {addMsg && <p className={`small ${addMsg.ok ? "ok-text" : "err-text"}`} role="status">{addMsg.text}</p>}
      </div>
    </article>
  );
}
