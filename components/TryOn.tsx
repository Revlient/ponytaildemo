"use client";

import { useEffect, useRef, useState } from "react";
import { GOALS, type Goal } from "@/config/settings";
import {
  lengthsFor, shadeByCode, sizeById, variantFor,
  type Catalog, type ShadeCode, type SizeId,
} from "@/lib/catalog";
import type { Analysis, Look } from "@/lib/looks";
import type { ShadeMatch } from "@/lib/match";
import { addToStoreCart, postToParent, setParentOrigin } from "@/lib/bridge";
import { track } from "@/lib/track";
import Capture, { type Captured } from "./Capture";
import Results, { type LookState } from "./Results";
import Handoff from "./Handoff";

type Phase = "consent" | "back" | "closeup" | "goal" | "analyzing" | "retake" | "results" | "unavailable";

const ANALYZE_STEPS = ["Reading your mid-lengths and ends", "Measuring tone and level", "Checking texture and thickness", "Matching your shade and picking three looks"];

export type TryOnProps = {
  embedded: boolean;
  parentOrigin: string | null;
  preselect: { size?: SizeId; shade?: ShadeCode };
  whatsapp: string | null;
  leadCapture: boolean;
};

export default function TryOn(props: TryOnProps) {
  const [phase, setPhase] = useState<Phase>("consent");
  const [consent, setConsent] = useState(false);
  const [back, setBack] = useState<Captured | null>(null);
  const [closeup, setCloseup] = useState<Captured | null>(null);
  const [goal, setGoal] = useState<Goal>("everyday");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [match, setMatch] = useState<ShadeMatch | null>(null);
  const [looks, setLooks] = useState<LookState[]>([]);
  const [tryOnId, setTryOnId] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const trackedLooks = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => setParentOrigin(props.parentOrigin), [props.parentOrigin]);
  useEffect(() => {
    fetch("/api/catalog").then((r) => (r.ok ? r.json() : null)).then(setCatalog).catch(() => setCatalog(null));
    try {
      const c = sessionStorage.getItem("og-access-code");
      if (c) setCode(c);
    } catch {}
  }, []);

  useEffect(() => {
    if (phase !== "analyzing") return;
    const t = setInterval(() => setStep((s) => s + 1), 1800);
    return () => clearInterval(t);
  }, [phase]);

  // looks_generated fires once, when every look has settled and at least one rendered.
  useEffect(() => {
    if (trackedLooks.current || !match || !looks.length || looks.some((l) => l.status === "loading")) return;
    const done = looks.filter((l) => l.status === "done").length;
    if (!done) return;
    trackedLooks.current = true;
    track({ name: "looks_generated", params: { shade: match.primary, confidence: match.confidence, looks: done } });
  }, [looks, match]);

  const go = (p: Phase) => {
    setPhase(p);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  async function post(url: string, payload: unknown) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...(code ? { "x-access-code": code } : {}) },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) setNeedCode(true);
    if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), { code: data.code as string | undefined });
    return data;
  }

  const unavailable = (e: unknown) => {
    const c = (e as { code?: string }).code;
    return c === "budget" || c === "unavailable";
  };

  async function generate(look: LookState, id = tryOnId) {
    if (!back || !closeup || !id) return;
    setLooks((ls) => ls.map((l) => (l.id === look.id ? { ...look, status: "loading", error: undefined, started: Date.now() } : l)));
    try {
      const data = await post("/api/generate", {
        tryOnId: id,
        back: back.dataUrl,
        closeup: closeup.dataUrl,
        size: look.size,
        shade: look.shade,
        inches: look.inches,
        style: look.style,
        aspect: back.width / back.height,
      });
      setLooks((ls) => ls.map((l) => (l.id === look.id ? { ...l, status: "done", image: data.image } : l)));
    } catch (e) {
      if (unavailable(e)) setNotice(e instanceof Error ? e.message : null);
      setLooks((ls) => ls.map((l) => (l.id === look.id ? { ...l, status: "error", error: e instanceof Error ? e.message : "Failed" } : l)));
    }
  }

  async function analyze() {
    if (!back || !closeup || !consent) return;
    setError(null);
    setNotice(null);
    setStep(0);
    trackedLooks.current = false;
    track({ name: "tryon_started", params: { goal, ...(props.preselect.size ? { product: props.preselect.size } : {}) } });
    go("analyzing");
    try {
      const data = await post("/api/analyze", { back: back.dataUrl, closeup: closeup.dataUrl, goal, size: props.preselect.size });
      const a: Analysis = data.analysis;
      setAnalysis(a);
      if (data.retake) return go("retake");
      setMatch(data.match);
      setTryOnId(data.tryOnId);
      const started = Date.now();
      const initial: LookState[] = (data.looks as Look[]).map((l) => ({ ...l, status: "loading", started }));
      setLooks(initial);
      go("results");
      initial.forEach((l, i) => setTimeout(() => generate(l, data.tryOnId), i * 400));
    } catch (e) {
      if (unavailable(e)) {
        setNotice(e instanceof Error ? e.message : null);
        return go("unavailable");
      }
      setError(e instanceof Error ? e.message : "Something went wrong.");
      go("goal");
    }
  }

  function changeShade(look: LookState, shade: ShadeCode) {
    const size = sizeById(look.size)!;
    const lengths = lengthsFor(catalog, size, shade);
    const inches = lengths.includes(look.inches) ? look.inches : lengths.reduce((b, l) => (Math.abs(l - look.inches) < Math.abs(b - look.inches) ? l : b), lengths[0] ?? look.inches);
    void generate({ ...look, shade, inches });
  }

  async function addToCart(look: LookState): Promise<string | null> {
    const size = sizeById(look.size)!;
    const shade = shadeByCode(look.shade)!;
    const v = variantFor(catalog, look.size, look.shade, look.inches);
    if (!v) return "This combination isn't available online yet. Our stylists can help.";
    if (!v.available) return "That one is sold out right now. Try another length or ask a stylist.";
    track({
      name: "add_to_cart",
      params: { variantId: v.numericId, itemName: size.name, variant: `${shade.name} / ${look.inches} inch`, price: catalog?.source === "storefront" ? v.price : 0, currency: v.currency || "AUD" },
    });
    if (props.embedded) {
      if (await addToStoreCart(v.numericId)) return null;
      if (catalog?.storeUrl) {
        window.open(`${catalog.storeUrl}/cart/${v.numericId}:1`, "_top");
        return null;
      }
      return "We couldn't reach the bag. Please add it from the product page.";
    }
    try {
      const data = await post("/api/cart", { size: look.size, shade: look.shade, inches: look.inches });
      window.location.href = data.url;
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Couldn't add to bag.";
    }
  }

  function reset() {
    setBack(null);
    setCloseup(null);
    setAnalysis(null);
    setMatch(null);
    setLooks([]);
    setTryOnId(null);
    setError(null);
    go("back");
  }

  const handoffMatch = match
    ? { shade: match.primary, backup: match.backupClose ? match.backup : undefined, confidence: match.confidence, look: looks[0] }
    : null;

  return (
    <div className="tryon" ref={topRef}>
      {props.embedded && (
        <button className="icon-btn embed-close" aria-label="Close try-on" onClick={() => postToParent({ type: "close" })}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      )}

      {needCode && (
        <div className="code-bar">
          <label htmlFor="accesscode">This preview is locked. Enter the access code you were given:</label>
          <div className="code-row">
            <input id="accesscode" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
            <button className="btn btn-small btn-primary" onClick={() => {
              try { sessionStorage.setItem("og-access-code", code); } catch {}
              setNeedCode(false);
            }}>Save</button>
          </div>
        </div>
      )}

      {phase === "consent" && (
        <section className="step" aria-labelledby="consent-h">
          <h3 id="consent-h" className="h3">Before we start</h3>
          <ul className="consent-points">
            <li>You&apos;ll take two photos: the back of your head and a close-up of your hair.</li>
            <li>They&apos;re used only to match your shade and create your previews, then discarded. We never store them.</li>
            <li>Your photos are processed by our AI provider to create the previews. Nothing about your face or body is analysed.</li>
          </ul>
          <label className="consent">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I agree to my photos being used to create my previews.</span>
          </label>
          <div className="step-actions">
            <button className="btn btn-primary btn-lg" disabled={!consent} onClick={() => go("back")}>Start</button>
          </div>
        </section>
      )}

      {phase === "back" && (
        <Capture kind="back" step={1} total={2} value={back} onChange={setBack} onNext={() => go("closeup")} onBack={() => go("consent")} />
      )}
      {phase === "closeup" && (
        <Capture kind="closeup" step={2} total={2} value={closeup} onChange={setCloseup} onNext={() => go("goal")} onBack={() => go("back")} />
      )}

      {(phase === "goal" || phase === "retake") && back && closeup && (
        <section className="step" aria-labelledby="goal-h">
          {phase === "retake" && analysis && (
            <div className="notice notice-warn" role="status">
              <strong>Let&apos;s retake a photo</strong>
              <ul>{(analysis.photoCheck.issues.length ? analysis.photoCheck.issues : ["We couldn't see your hair clearly."]).map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          )}
          <div className="thumbs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <button onClick={() => go("back")} aria-label="Retake back-of-head photo"><img src={back.dataUrl} alt="" /><span>Change</span></button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <button onClick={() => go("closeup")} aria-label="Retake close-up photo"><img src={closeup.dataUrl} alt="" /><span>Change</span></button>
          </div>
          <fieldset className="goal">
            <legend>What look are you after?</legend>
            <div className="goal-row">
              {GOALS.map((g) => (
                <label key={g.id} className={`goal-opt ${goal === g.id ? "is-on" : ""}`}>
                  <input type="radio" name="goal" value={g.id} checked={goal === g.id} onChange={() => setGoal(g.id)} />
                  <strong>{g.label}</strong>
                  <span>{g.note}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p className="notice notice-err" role="alert">{error}</p>}
          <div className="step-actions">
            <button className="btn btn-primary btn-lg" onClick={analyze}>Find my ponytail</button>
            <span className="muted small">Takes about 30 seconds</span>
          </div>
        </section>
      )}

      {phase === "analyzing" && back && (
        <div className="analyzing" role="status" aria-live="polite">
          <div className="scan">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={back.dataUrl} alt="" />
            <span className="scan-line" />
          </div>
          <div>
            <p className="eyebrow-plain">Matching your hair</p>
            <h3 className="h3">{ANALYZE_STEPS[Math.min(step, ANALYZE_STEPS.length - 1)]}…</h3>
            <ol className="steps-mini">
              {ANALYZE_STEPS.map((s, i) => (
                <li key={s} className={i < step ? "done" : i === Math.min(step, ANALYZE_STEPS.length - 1) ? "now" : ""}>{s}</li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {phase === "unavailable" && (
        <section className="step">
          <h3 className="h3">Let a stylist match you</h3>
          <p className="muted">{notice || "The AI try-on is taking a break right now."} Send us a message and our team will match your shade personally.</p>
          <Handoff whatsapp={props.whatsapp} leadCapture={props.leadCapture} match={null} />
        </section>
      )}

      {phase === "results" && analysis && match && back && closeup && (
        <Results
          analysis={analysis}
          match={match}
          looks={looks}
          back={back}
          closeup={closeup}
          catalog={catalog}
          notice={notice}
          preselectShade={props.preselect.shade}
          onRetry={(l) => generate(l)}
          onShade={changeShade}
          onAdd={addToCart}
          onRestart={reset}
          handoff={<Handoff whatsapp={props.whatsapp} leadCapture={props.leadCapture} match={handoffMatch} />}
        />
      )}
    </div>
  );
}
