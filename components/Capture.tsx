"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { captureVideo, prepareImage, type Prepared } from "@/lib/image";
import { checkQuality, type QualityResult } from "@/lib/quality";

type Kind = "back" | "closeup";

const COPY: Record<Kind, { title: string; lead: string; tips: string[]; facing: "user" | "environment"; timer: number }> = {
  back: {
    title: "The back of your head",
    lead: "Tie your hair where you'd wear the ponytail, then line your head up with the guide.",
    tips: ["Ask a friend, or use the 5-second timer", "Head and shoulders inside the outline", "Even light, no strong shadows"],
    facing: "environment",
    timer: 5,
  },
  closeup: {
    title: "A close-up of your hair",
    lead: "Fill the square with your lengths. We read colour from the mid-lengths and ends, not the roots.",
    tips: ["Near a window, in daylight", "No filters, flash or beauty mode", "Tap the screen to focus on your hair"],
    facing: "environment",
    timer: 0,
  },
};

export type Captured = Prepared & { quality: QualityResult };

export default function Capture({ kind, step, total, value, onChange, onNext, onBack }: {
  kind: Kind;
  step: number;
  total: number;
  value: Captured | null;
  onChange: (v: Captured | null) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const c = COPY[kind];
  const [camera, setCamera] = useState(false);
  const [facing, setFacing] = useState(c.facing);
  const [timer, setTimer] = useState(c.timer);
  const [count, setCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canUseCamera = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  useEffect(() => {
    if (!camera) {
      stop();
      return;
    }
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stop();
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => {
        setError("We couldn't open your camera. You can upload a photo instead.");
        setCamera(false);
      });
    return () => {
      cancelled = true;
    };
  }, [camera, facing, stop]);

  async function accept(p: Prepared) {
    setChecking(true);
    try {
      const quality = await checkQuality(p.dataUrl, p.width, p.height, kind);
      onChange({ ...p, quality });
    } catch {
      onChange({ ...p, quality: { status: "ok", checks: [], metrics: { blur: 0, mean: 0, clipped: 0 } } });
    } finally {
      setChecking(false);
    }
  }

  async function onFile(file?: File | null) {
    if (!file) return;
    setError(null);
    try {
      await accept(await prepareImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo couldn't be used.");
    }
  }

  function shoot() {
    const fire = () => {
      const v = videoRef.current;
      if (!v || !v.videoWidth) return;
      const shot = captureVideo(v);
      setCamera(false);
      void accept(shot);
    };
    if (!timer) return fire();
    let n = timer;
    setCount(n);
    const t = setInterval(() => {
      n -= 1;
      setCount(n);
      if (n <= 0) {
        clearInterval(t);
        fire();
      }
    }, 1000);
  }

  const q = value?.quality;
  const inputId = `file-${kind}`;

  return (
    <section className="step" aria-labelledby={`${kind}-h`}>
      <p className="step-count">Photo {step} of {total}</p>
      <h3 id={`${kind}-h`} className="h3">{c.title}</h3>
      <p className="muted">{c.lead}</p>

      <div className={`frame frame-${kind}`}>
        {camera ? (
          <>
            <video ref={videoRef} autoPlay playsInline muted className={facing === "user" ? "mirror" : ""} />
            {kind === "back" ? <BackGuide /> : <CloseGuide />}
            {count > 0 && <span className="countdown" aria-live="assertive">{count}</span>}
          </>
        ) : value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value.dataUrl} alt={`Your ${kind === "back" ? "back-of-head" : "hair close-up"} photo`} />
        ) : (
          <div className="frame-empty">{kind === "back" ? <BackGuide /> : <CloseGuide />}</div>
        )}
      </div>

      {checking && <p className="small muted" role="status">Checking your photo…</p>}

      {q && !camera && (
        <ul className="checks" aria-label="Photo check">
          {q.checks.filter((x) => x.status !== "ok" || x.id !== "size").map((x) => (
            <li key={x.id} className={`check check-${x.status}`}>{x.label}</li>
          ))}
        </ul>
      )}

      {!value && !camera && (
        <ul className="tips">{c.tips.map((t) => <li key={t}>{t}</li>)}</ul>
      )}

      {error && <p className="notice notice-err" role="alert">{error}</p>}

      <div className="step-actions">
        {camera ? (
          <>
            <button className="btn btn-primary btn-lg" onClick={shoot} disabled={count > 0}>
              {timer ? `Take photo in ${timer}s` : "Take photo"}
            </button>
            <div className="cam-row">
              <button className="btn btn-ghost btn-small" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}>Flip camera</button>
              <button className="btn btn-ghost btn-small" onClick={() => setTimer((t) => (t ? 0 : 5))} aria-pressed={!!timer}>Timer {timer ? "on" : "off"}</button>
              <button className="btn btn-ghost btn-small" onClick={() => setCamera(false)}>Cancel</button>
            </div>
          </>
        ) : value ? (
          <>
            {q?.status === "block" ? (
              <button className="btn btn-primary btn-lg" onClick={() => { onChange(null); if (canUseCamera) setCamera(true); }}>Retake photo</button>
            ) : (
              <button className="btn btn-primary btn-lg" onClick={onNext}>{q?.status === "warn" ? "Use this photo anyway" : "Looks good, next"}</button>
            )}
            <div className="cam-row">
              {q?.status !== "block" && <button className="btn btn-ghost btn-small" onClick={() => { onChange(null); if (canUseCamera) setCamera(true); }}>Retake</button>}
              <label htmlFor={inputId} className="btn btn-ghost btn-small">Upload a different photo</label>
            </div>
          </>
        ) : (
          <>
            {canUseCamera && <button className="btn btn-primary btn-lg" onClick={() => { setError(null); setCamera(true); }}>Open camera</button>}
            <label htmlFor={inputId} className={`btn ${canUseCamera ? "btn-ghost" : "btn-primary btn-lg"}`}>Upload a photo</label>
          </>
        )}
        <input id={inputId} type="file" accept="image/*" className="sr-only" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        <button className="link-btn" onClick={() => { setCamera(false); onBack(); }}>Back</button>
      </div>
    </section>
  );
}

function BackGuide() {
  return (
    <svg viewBox="0 0 300 400" className="guide" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <path d="M40,400 C46,330 92,306 122,298 L126,268 L174,268 L178,298 C208,306 254,330 260,400" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="8 7" />
      <ellipse cx="150" cy="180" rx="68" ry="84" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="8 7" />
      <rect x="134" y="118" width="32" height="12" rx="6" fill="var(--highlight)" />
      <text x="150" y="40" textAnchor="middle" fontSize="18" fill="currentColor">Back of head here</text>
    </svg>
  );
}

function CloseGuide() {
  return (
    <svg viewBox="0 0 300 400" className="guide" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect x="50" y="100" width="200" height="200" rx="14" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="8 7" />
      <text x="150" y="80" textAnchor="middle" fontSize="18" fill="currentColor">Fill with your lengths</text>
    </svg>
  );
}
