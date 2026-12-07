"use client";

import { useState } from "react";

export default function BeforeAfter({ before, after, alt, ratio }: { before: string; after: string; alt: string; ratio: number }) {
  const [pos, setPos] = useState(55);
  return (
    <div className="ba" style={{ aspectRatio: String(ratio) }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={after} alt={alt} className="ba-img" draggable={false} />
      <div className="ba-before" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={before} alt="Your original photo" className="ba-img" draggable={false} />
      </div>
      <div className="ba-handle" style={{ left: `${pos}%` }} aria-hidden="true">
        <span>
          <svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 6l-5 6 5 6M15 6l5 6-5 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </div>
      <span className="ba-tag ba-tag-l">Before</span>
      <span className="ba-tag ba-tag-r">After</span>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Drag to compare before and after"
        className="ba-range"
      />
    </div>
  );
}
