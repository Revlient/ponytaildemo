"use client";

import { useEffect, useRef, useState } from "react";
import {
  formatPrice, priceFor, productById, shadeByCode, shadeGradient, SHADES,
  type ShadeCode,
} from "@/lib/catalog";
import type { Analysis, Goal, Look } from "@/lib/looks";
import { prepareImage, prepareSample, type Prepared } from "@/lib/image";
import { SAMPLES, type Sample } from "@/lib/samples";
import BeforeAfter from "./BeforeAfter";
import { useCart } from "./Cart";

type LookState = Look & { status: "loading" | "done" | "error"; image?: string; error?: string; started: number };
type Phase = "upload" | "analyzing" | "retake" | "results";

const GOAL_OPTIONS: { id: Goal; label: string; note: string }[] = [
  { id: "everyday", label: "Everyday", note: "Natural, 18″ to start" },
  { id: "glam", label: "Glam volume", note: "Fuller, 22″ to start" },
  { id: "long", label: "Extra long", note: "Dramatic, 26″" },
];

const ANALYZE_STEPS = ["Reading your mid-lengths and ends", "Comparing against 12 shades", "Checking texture and thickness", "Picking three looks for you"];

const pretty: Record<string, string> = {
  straight: "Straight", wavy: "Wavy", curly: "Curly", coily: "Coily",
  fine: "Fine", medium: "Medium", thick: "Thick",
  short: "Short", shoulder: "Shoulder length", "mid-back": "Mid-back", long: "Long",
  cool: "Cool", neutral: "Neutral", warm: "Warm",
};

export default function TryOn() {
  const [back, setBack] = useState<Prepared | null>(null);
  const [closeup, setCloseup] = useState<Prepared | null>(null);
  const [goal, setGoal] = useState<Goal>("everyday");
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<Phase>("upload");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [looks, setLooks] = useState<LookState[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [sample, setSample] = useState<Sample | null>(null);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const c = sessionStorage.getItem("mm-demo-code");
      if (c) setCode(c);
    } catch {}
  }, []);

  const anyLoading = looks.some((l) => l.status === "loading");
  useEffect(() => {
    if (!anyLoading && phase !== "analyzing") return;
    const t = setInterval(() => {
      setNow(Date.now());
      setStep((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [anyLoading, phase]);

  const post = async (url: string, payload: unknown) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...(code ? { "x-demo-code": code } : {}) },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) setNeedCode(true);
    if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
    return data;
  };

  const scrollTop = () => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  async function onFile(kind: "back" | "closeup", file?: File | null) {
    if (!file) return;
    setError(null);
    try {
      const img = await prepareImage(file);
      (kind === "back" ? setBack : setCloseup)(img);
      setSample(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo couldn't be used.");
    }
  }

  async function useSample(s: Sample) {
    setError(null);
    setLoadingSample(s.id);
    try {
      const res = await fetch(`/api/sample?id=${s.id}&w=1400`);
      if (!res.ok) throw new Error("That sample didn't load. Try another one.");
      const { back: b, closeup: c } = await prepareSample(await res.blob(), s.closeup);
      setBack(b);
      setCloseup(c);
      setSample(s);
      setConsent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That sample didn't load.");
    } finally {
      setLoadingSample(null);
    }
  }

  async function generate(look: LookState, a: Analysis) {
    if (!back || !closeup) return;
    setLooks((ls) => ls.map((l) => (l.id === look.id ? { ...l, status: "loading", error: undefined, started: Date.now() } : l)));
    try {
      const data = await post("/api/generate", {
        back: back.dataUrl,
        closeup: closeup.dataUrl,
        product: look.product,
        shade: look.shade,
        inches: look.inches,
        tied: a.hair.tiedInPonytail,
        height: a.hair.ponytailHeight,
        aspect: back.width / back.height,
      });
      setLooks((ls) => ls.map((l) => (l.id === look.id ? { ...l, status: "done", image: data.image } : l)));
    } catch (e) {
      setLooks((ls) => ls.map((l) => (l.id === look.id ? { ...l, status: "error", error: e instanceof Error ? e.message : "Failed" } : l)));
    }
  }

  async function analyze() {
    if (!back || !closeup || !consent) return;
    setError(null);
    setPhase("analyzing");
    setStep(0);
    scrollTop();
    try {
      const data = await post("/api/analyze", { back: back.dataUrl, closeup: closeup.dataUrl, goal });
      const a: Analysis = data.analysis;
      setAnalysis(a);
      if (!a.photoCheck.canProceed) {
        setPhase("retake");
        return;
      }
      const started = Date.now();
      const initial: LookState[] = (data.looks as Look[]).map((l) => ({ ...l, status: "loading", started }));
      setLooks(initial);
      setPhase("results");
      initial.forEach((l, i) => setTimeout(() => generate(l, a), i * 400));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setPhase("upload");
    }
  }

  function changeShade(look: LookState, shade: ShadeCode) {
    if (!analysis) return;
    const next = { ...look, shade };
    setLooks((ls) => ls.map((l) => (l.id === look.id ? next : l)));
    generate(next, analysis);
  }

  function reset(keepPhotos = false) {
    setPhase("upload");
    setAnalysis(null);
    setLooks([]);
    setError(null);
    if (!keepPhotos) {
      setBack(null);
      setCloseup(null);
      setSample(null);
    }
    scrollTop();
  }

  const ready = !!back && !!closeup && consent;

  return (
    <div className="tryon" ref={topRef}>
      {needCode && (
        <div className="code-bar">
          <label htmlFor="democode">This demo is locked. Enter the access code you were given:</label>
          <div className="code-row">
            <input id="democode" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
            <button className="btn btn-small btn-primary" onClick={() => {
              try { sessionStorage.setItem("mm-demo-code", code); } catch {}
              setNeedCode(false);
            }}>Save</button>
          </div>
        </div>
      )}

      {(phase === "upload" || phase === "retake") && (
        <div className="tryon-upload">
          {phase === "retake" && analysis && (
            <div className="notice notice-warn" role="status">
              <strong>Let&apos;s retake one photo</strong>
              <ul>{(analysis.photoCheck.issues.length ? analysis.photoCheck.issues : ["We couldn't see the back of your head clearly."]).map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          )}
          <div className="samples">
            <p className="samples-head"><strong>No photos to hand?</strong> <span className="muted">Tap a sample customer to fill both photos.</span></p>
            <div className="samples-row">
              {SAMPLES.map((s) => (
                <button key={s.id} type="button" className={`sample ${sample?.id === s.id ? "is-on" : ""}`} onClick={() => useSample(s)} disabled={!!loadingSample} aria-pressed={sample?.id === s.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/sample?id=${s.id}&w=240`} alt="" loading="lazy" />
                  <span className="sample-text">
                    <strong>{s.label}</strong>
                    <small>{s.note}</small>
                  </span>
                  {loadingSample === s.id && <span className="spinner spinner-sm" aria-label="Loading sample" />}
                </button>
              ))}
            </div>
            {sample && (
              <p className="small muted">Sample photo by {sample.credit} on <a href={sample.page} target="_blank" rel="noreferrer">Unsplash</a></p>
            )}
          </div>

          <div className="upload-grid">
            <UploadCard
              n={1}
              title="Back of your head"
              tips={["Tie your hair where you'd wear the ponytail", "Ask a friend, or use a mirror selfie", "Head and shoulders in frame"]}
              guide={<BackGuide />}
              value={back}
              onFile={(f) => onFile("back", f)}
              onClear={() => { setBack(null); setSample(null); }}
            />
            <UploadCard
              n={2}
              title="Close-up of your hair"
              tips={["Near a window, in daylight", "Focus on the lengths, not the roots", "No filters or flash"]}
              guide={<CloseGuide />}
              value={closeup}
              onFile={(f) => onFile("closeup", f)}
              onClear={() => { setCloseup(null); setSample(null); }}
            />
          </div>

          <fieldset className="goal">
            <legend>What look are you after?</legend>
            <div className="goal-row">
              {GOAL_OPTIONS.map((g) => (
                <label key={g.id} className={`goal-opt ${goal === g.id ? "is-on" : ""}`}>
                  <input type="radio" name="goal" value={g.id} checked={goal === g.id} onChange={() => setGoal(g.id)} />
                  <strong>{g.label}</strong>
                  <span>{g.note}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="consent">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I&apos;m happy for my two photos to be used to create my previews. They aren&apos;t saved after this visit.</span>
          </label>

          {error && <p className="notice notice-err" role="alert">{error}</p>}

          <div className="tryon-cta">
            <button className="btn btn-primary btn-lg" disabled={!ready} onClick={analyze}>
              Find my ponytail
            </button>
            <span className="muted small">{!back || !closeup ? "Add both photos to continue" : !consent ? "Tick the box above to continue" : "Takes about 30 seconds"}</span>
          </div>
        </div>
      )}

      {phase === "analyzing" && back && (
        <div className="analyzing">
          <div className="scan">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={back.dataUrl} alt="Your photo being analysed" />
            <span className="scan-line" />
          </div>
          <div>
            <p className="eyebrow-plain">Matching your hair</p>
            <h3 className="h3">{ANALYZE_STEPS[Math.min(Math.floor(step / 2), ANALYZE_STEPS.length - 1)]}…</h3>
            <ol className="steps-mini">
              {ANALYZE_STEPS.map((s, i) => (
                <li key={s} className={i < Math.floor(step / 2) ? "done" : i === Math.floor(step / 2) ? "now" : ""}>{s}</li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {phase === "results" && analysis && back && closeup && (
        <div className="results">
          <Profile analysis={analysis} back={back} closeup={closeup} onRestart={() => reset()} />
          <div className="looks">
            {looks.map((l) => (
              <LookCard
                key={l.id}
                look={l}
                before={back.dataUrl}
                ratio={back.width / back.height}
                elapsed={Math.max(0, Math.round((now - l.started) / 1000))}
                onRetry={() => generate(l, analysis)}
                onShade={(s) => changeShade(l, s)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function UploadCard(props: {
  n: number; title: string; tips: string[]; guide: React.ReactNode; value: Prepared | null;
  onFile: (f?: File | null) => void; onClear: () => void;
}) {
  const [drag, setDrag] = useState(false);
  const id = `file-${props.n}`;
  return (
    <div
      className={`upload-card ${drag ? "is-drag" : ""} ${props.value ? "has-photo" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); props.onFile(e.dataTransfer.files?.[0]); }}
    >
      <div className="upload-head">
        <span className="num">{props.n}</span>
        <h3>{props.title}</h3>
      </div>
      <div className="upload-frame">
        {props.value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={props.value.dataUrl} alt={`${props.title} preview`} />
        ) : (
          props.guide
        )}
      </div>
      {!props.value && (
        <ul className="tips">{props.tips.map((t) => <li key={t}>{t}</li>)}</ul>
      )}
      <div className="upload-actions">
        <label htmlFor={id} className={`btn ${props.value ? "btn-ghost" : "btn-dark"} btn-block`}>
          {props.value ? "Change photo" : "Upload or take photo"}
        </label>
        <input id={id} type="file" accept="image/*" className="sr-only" onChange={(e) => { props.onFile(e.target.files?.[0]); e.target.value = ""; }} />
        {props.value && <button className="link-btn" onClick={props.onClear}>Remove</button>}
      </div>
    </div>
  );
}

function Profile({ analysis, back, closeup, onRestart }: { analysis: Analysis; back: Prepared; closeup: Prepared; onRestart: () => void }) {
  const s = shadeByCode(analysis.shadeMatch.primary)!;
  const alt = shadeByCode(analysis.shadeMatch.alternate)!;
  const h = analysis.hair;
  return (
    <aside className="profile">
      <div className="profile-photos">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={back.dataUrl} alt="Your back-of-head photo" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={closeup.dataUrl} alt="Your hair close-up" />
      </div>
      <p className="eyebrow-plain">Your shade match</p>
      <div className="match">
        <span className="swatch swatch-xl" style={{ background: shadeGradient(s) }} />
        <div>
          <strong className="match-name">{s.label} {s.name}</strong>
          <span className="muted small">Confidence {Math.round(analysis.shadeMatch.confidence)}%</span>
        </div>
      </div>
      <p className="profile-reason">{analysis.shadeMatch.reason}</p>
      <dl className="facts">
        <div><dt>Your colour</dt><dd>{h.colorDescription}</dd></div>
        <div><dt>Texture</dt><dd>{pretty[h.texture]}</dd></div>
        <div><dt>Thickness</dt><dd>{pretty[h.thickness]}</dd></div>
        <div><dt>Length now</dt><dd>{pretty[h.currentLength]}</dd></div>
        <div><dt>Undertone</dt><dd>{pretty[h.undertone]}</dd></div>
      </dl>
      <div className="alt">
        <span className="swatch" style={{ background: shadeGradient(alt) }} />
        <span className="small">Also close: <strong>{alt.label} {alt.name}</strong>. Switch any look to it below.</span>
      </div>
      {analysis.photoCheck.issues.length > 0 && (
        <p className="small muted">Tip for a sharper match: {analysis.photoCheck.issues[0]}</p>
      )}
      <button className="btn btn-ghost btn-block" onClick={onRestart}>Start again with new photos</button>
    </aside>
  );
}

function LookCard({ look, before, ratio, elapsed, onRetry, onShade }: {
  look: LookState; before: string; ratio: number; elapsed: number; onRetry: () => void; onShade: (s: ShadeCode) => void;
}) {
  const { add } = useCart();
  const p = productById(look.product)!;
  const s = shadeByCode(look.shade)!;
  const price = priceFor(look.product, look.inches);
  return (
    <article className="look">
      <header className="look-head">
        <h3>{look.title}</h3>
        <p className="muted small">{look.why}</p>
      </header>
      <div className="look-media" style={{ aspectRatio: String(ratio) }}>
        {look.status === "done" && look.image ? (
          <BeforeAfter before={before} after={look.image} ratio={ratio} alt={`You wearing ${p.name} in ${s.name}, ${look.inches} inches`} />
        ) : (
          <div className={`look-wait ${look.status === "error" ? "is-err" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={before} alt="" aria-hidden="true" />
            <div className="look-wait-inner">
              {look.status === "loading" ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  <strong>Styling your ponytail</strong>
                  <span className="small">{elapsed}s · usually 15–30s</span>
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
            <strong>{p.name}</strong>
            <span className="small muted">{s.label} {s.name} · {look.inches}″ · {p.short}</span>
          </div>
          <span className="price">{formatPrice(price)}</span>
        </div>
        <div className="look-actions">
          <button className="btn btn-primary" onClick={() => add({ product: look.product, shade: look.shade, inches: look.inches })}>Add to bag</button>
          {look.status === "done" && look.image && (
            <a className="btn btn-ghost" href={look.image} download={`ponytail-${look.product}-${look.shade}-${look.inches}in.png`}>Save image</a>
          )}
        </div>
        <label className="shade-switch">
          <span className="small muted">Try another shade</span>
          <select value={look.shade} disabled={look.status === "loading"} onChange={(e) => onShade(e.target.value as ShadeCode)}>
            {SHADES.map((x) => <option key={x.code} value={x.code}>{x.label} {x.name}</option>)}
          </select>
        </label>
      </div>
    </article>
  );
}

function BackGuide() {
  return (
    <svg viewBox="0 0 200 200" className="guide" aria-hidden="true">
      <path d="M20,200 C26,160 52,146 80,140 L84,118 L116,118 L120,140 C148,146 174,160 180,200 Z" fill="var(--guide-fill)" />
      <ellipse cx="100" cy="86" rx="40" ry="46" fill="var(--guide-fill-2)" />
      <path d="M100,58 C120,70 128,110 118,170" fill="none" stroke="var(--ribbon)" strokeWidth="2.5" strokeDasharray="5 5" strokeLinecap="round" />
      <rect x="90" y="52" width="20" height="7" rx="3.5" fill="var(--ribbon)" />
      <path d="M14,30 V14 H30 M170,14 H186 V30 M186,170 V186 H170 M30,186 H14 V170" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
    </svg>
  );
}

function CloseGuide() {
  return (
    <svg viewBox="0 0 200 200" className="guide" aria-hidden="true">
      {[...Array(9)].map((_, i) => (
        <path key={i} d={`M${40 + i * 15},20 C${30 + i * 15},80 ${60 + i * 15},120 ${44 + i * 15},190`} fill="none" stroke="var(--guide-fill-2)" strokeWidth="7" strokeLinecap="round" />
      ))}
      <rect x="62" y="62" width="76" height="76" rx="8" fill="none" stroke="var(--ribbon)" strokeWidth="2.5" strokeDasharray="6 5" />
      <circle cx="166" cy="34" r="14" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <path key={a} d="M166,12 V6" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" transform={`rotate(${a} 166 34)`} />
      ))}
    </svg>
  );
}
