"use client";

import React, { useEffect, useState } from "react";
import { easeOut } from "./shared";
import { prefersReducedMotion, useCountUp } from "@/lib/useCountUp";
import { fmtInt, fmtPct } from "@/lib/format";

export interface DonutSegment {
  key: number;
  label: string;
  value: number;
  /** Fixed per entity, so a filter never repaints the others */
  color: string;
}

const SIZE = 184;
const STROKE = 18;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const GAP = 3; // surface gap between segments, in px along the ring

/**
 * Share of a whole, with the total in the center. The ring sweeps in once on first data.
 * Choosing a segment or its legend row selects it (and dims the rest); choosing it again clears.
 */
export function DonutChart({
  segments,
  selectedKey,
  onSelect,
  busy = false,
}: {
  segments: DonutSegment[];
  selectedKey: number | null;
  onSelect: (key: number | null) => void;
  busy?: boolean;
}) {
  const [sweep, setSweep] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const total = segments.reduce((s, d) => s + d.value, 0);
  const hasData = total > 0;

  useEffect(() => {
    if (!hasData) return;
    if (prefersReducedMotion()) {
      setSweep(1);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 700);
      setSweep(easeOut(p));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [hasData]);

  const focusKey = hovered ?? selectedKey;
  const focus = segments.find((s) => s.key === focusKey) ?? null;
  const centerValue = useCountUp(focus ? focus.value : total);

  let offset = 0;
  const arcs = segments.map((s) => {
    const len = hasData ? (s.value / total) * C : 0;
    const start = offset;
    offset += len;
    return { ...s, start, len };
  });

  return (
    <div className={`flex flex-col items-center gap-6 transition-opacity duration-base ease-standard sm:flex-row lg:flex-col xl:flex-row ${busy ? "opacity-50" : ""}`}>
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" className="-rotate-90">
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--c-raised)" strokeWidth={STROKE} />
          {arcs.map((a) => {
            const drawn = Math.max(0, Math.min(a.len, sweep * C - a.start) - GAP);
            const dimmed = focusKey !== null && focusKey !== a.key;
            return (
              <g key={a.key}>
                <circle
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={R}
                  fill="none"
                  stroke={a.color}
                  strokeWidth={STROKE}
                  strokeDasharray={`${drawn} ${C}`}
                  strokeDashoffset={-a.start}
                  opacity={dimmed ? 0.3 : 1}
                  className="transition-opacity duration-fast ease-standard"
                />
                {/* Wider invisible ring as the pointer target */}
                <circle
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={R}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={STROKE + 12}
                  strokeDasharray={`${Math.max(0, a.len - GAP)} ${C}`}
                  strokeDashoffset={-a.start}
                  className="cursor-pointer"
                  style={{ pointerEvents: "stroke" }}
                  onPointerEnter={() => setHovered(a.key)}
                  onPointerLeave={() => setHovered(null)}
                  onClick={() => onSelect(selectedKey === a.key ? null : a.key)}
                />
              </g>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-num text-[28px] font-semibold leading-8 text-fg">
            {centerValue === null ? "—" : fmtInt(centerValue)}
          </span>
          <span className="mt-0.5 max-w-[110px] truncate text-[12px] text-fg-3">{focus ? focus.label : "All games"}</span>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-1">
        {segments.map((s) => {
          const selected = selectedKey === s.key;
          return (
            <li key={s.key}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(selected ? null : s.key)}
                onPointerEnter={() => setHovered(s.key)}
                onPointerLeave={() => setHovered(null)}
                onFocus={() => setHovered(s.key)}
                onBlur={() => setHovered(null)}
                className={`flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-left text-[13px] transition-colors duration-fast ease-standard ${
                  selected ? "bg-raised text-fg" : "text-fg-2 hover:bg-raised/60 hover:text-fg"
                }`}
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{s.label}</span>
                <span className="font-num tabular-nums text-fg">{fmtInt(s.value)}</span>
                <span className="w-12 text-right font-num tabular-nums text-fg-3">
                  {hasData ? fmtPct((s.value / total) * 100, 0) : "—"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
