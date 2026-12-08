"use client";

import { useRef, useState } from "react";

/** Before / after comparison slider. Drag the divider to compare. */
export default function BeforeAfter({
  before,
  after,
  beforeLabel = "Before",
  afterLabel = "After — AI try-on",
}: {
  before: string;
  after: string;
  beforeLabel?: string;
  afterLabel?: string;
}) {
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);

  const update = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(4, Math.min(96, pct)));
  };

  return (
    <div
      ref={ref}
      className="ba"
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        update(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.buttons & 1) update(e.clientX);
      }}
      role="slider"
      aria-label="Before and after comparison"
      aria-valuenow={Math.round(pos)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") setPos((p) => Math.max(4, p - 4));
        if (e.key === "ArrowRight") setPos((p) => Math.min(96, p + 4));
      }}
    >
      <img src={before} alt={beforeLabel} draggable={false} />
      <div className="ba-after" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        <img src={after} alt={afterLabel} draggable={false} />
      </div>
      <div className="ba-divider" style={{ left: `${pos}%` }}>
        <div className="ba-handle">↔</div>
      </div>
      <span className="ba-tag ba-tag-left">{beforeLabel}</span>
      <span className="ba-tag ba-tag-right">{afterLabel}</span>
      <style jsx>{`
        .ba { position: relative; width: 100%; height: 100%; overflow: hidden; cursor: ew-resize; touch-action: none; user-select: none; }
        .ba > img, .ba-after img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .ba-after { position: absolute; inset: 0; }
        .ba-divider { position: absolute; top: 0; bottom: 0; width: 2px; background: #fff; box-shadow: 0 0 8px rgba(0,0,0,0.4); transform: translateX(-1px); }
        .ba-handle { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 36px; height: 36px; border-radius: 50%; background: #fff; color: #1b1b1f; display: flex; align-items: center; justify-content: center; font-size: 15px; box-shadow: 0 2px 10px rgba(0,0,0,0.35); }
        .ba-tag { position: absolute; top: 10px; font-size: 11px; font-weight: 700; background: rgba(0,0,0,0.65); color: #fff; padding: 4px 9px; border-radius: 999px; }
        .ba-tag-left { left: 10px; }
        .ba-tag-right { right: 10px; }
      `}</style>
    </div>
  );
}
