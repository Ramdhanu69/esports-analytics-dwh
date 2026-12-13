"use client";

import React, { useMemo, useState } from "react";
import { axisNumber, niceScale, useElementWidth, useTweenedMap } from "./shared";
import { fmtInt } from "@/lib/format";

export interface BarDatum {
  key: string;
  /** Full label for the tooltip and table, e.g. "October 2026" */
  label: string;
  /** Short axis label, e.g. "Oct" */
  short: string;
  value: number;
}

const MARGIN = { top: 24, right: 8, bottom: 28, left: 44 };

/**
 * Columns from one baseline: cobalt, with the latest one in lime and its value on the cap.
 * Bars rise in a left-to-right wave on first data and tween to new heights when the data
 * changes. Hover or arrow keys show one bar's value; a hidden table carries every value.
 */
export function BarChart({
  data,
  unit,
  height = 220,
  highlightLast = true,
  busy = false,
  label,
  format = fmtInt,
}: {
  data: BarDatum[];
  /** Plural noun for the tooltip, e.g. "matches" */
  unit: string;
  height?: number;
  highlightLast?: boolean;
  busy?: boolean;
  label: string;
  format?: (n: number) => string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const plotW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotH = height;
  const { top, ticks } = useMemo(() => niceScale(Math.max(0, ...data.map((d) => d.value))), [data]);

  const n = data.length;
  const band = n ? plotW / n : 0;
  const barW = Math.max(1, Math.min(24, band - 2, band * 0.72));
  const labelEvery = Math.max(1, Math.ceil((n * 40) / Math.max(plotW, 1)));

  // Bars tween in pixel height, so a change of axis scale also animates smoothly
  const heights = useTweenedMap(
    data.map((d) => ({ key: d.key, value: (d.value / top) * plotH })),
    { duration: 360, stagger: Math.min(40, 240 / Math.max(n, 1)) },
  );

  const pick = (clientX: number, rect: DOMRect) => {
    const x = clientX - rect.left - MARGIN.left;
    if (x < 0 || x > plotW || !n) return null;
    return Math.min(n - 1, Math.floor(x / band));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!n) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const step = e.key === "ArrowRight" ? 1 : -1;
      setActive((i) => Math.min(n - 1, Math.max(0, (i ?? n - 1) + (i === null ? 0 : step))));
    } else if (e.key === "Home") {
      setActive(0);
    } else if (e.key === "End") {
      setActive(n - 1);
    }
  };

  const activeDatum = active !== null ? data[active] : null;
  const tipX = active !== null ? MARGIN.left + band * active + band / 2 : 0;
  const tipY = active !== null ? MARGIN.top + plotH - (heights[data[active].key] ?? 0) : 0;

  return (
    <div
      ref={ref}
      className={`relative transition-opacity duration-base ease-standard ${busy ? "opacity-50" : ""}`}
      style={{ height: plotH + MARGIN.top + MARGIN.bottom }}
    >
      {width > 0 && (
        <svg
          width={width}
          height={plotH + MARGIN.top + MARGIN.bottom}
          role="img"
          aria-label={`${label}. Use the arrow keys to read each value.`}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onFocus={() => setActive((i) => i ?? n - 1)}
          onBlur={() => setActive(null)}
          onPointerMove={(e) => setActive(pick(e.clientX, e.currentTarget.getBoundingClientRect()))}
          onPointerLeave={() => setActive(null)}
          className="block rounded-[4px] outline-offset-4"
        >
          {/* Gridlines and y-axis */}
          {ticks.map((t) => {
            const y = MARGIN.top + plotH - (t / top) * plotH;
            return (
              <g key={t}>
                <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y} y2={y} stroke="var(--c-line)" strokeWidth={1} />
                <text
                  x={MARGIN.left - 8}
                  y={y}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-fg-3 font-num text-[11px] tabular-nums"
                >
                  {axisNumber(t)}
                </text>
              </g>
            );
          })}

          {/* Bars: 4px rounded data end, square at the baseline */}
          {data.map((d, i) => {
            const h = Math.max(0, heights[d.key] ?? 0);
            const x = MARGIN.left + band * i + (band - barW) / 2;
            const y = MARGIN.top + plotH - h;
            const r = Math.min(4, barW / 2, h);
            const isLast = highlightLast && i === n - 1;
            const isActive = active === i;
            const fill = isLast ? "var(--c-signal)" : isActive ? "var(--c-accent-bright)" : "var(--c-accent)";
            return (
              <path
                key={d.key}
                d={`M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + barW - r},${y} Q${x + barW},${y} ${x + barW},${y + r} L${x + barW},${y + h} Z`}
                fill={fill}
                opacity={active === null || isActive ? 1 : 0.45}
                className="transition-[fill,opacity] duration-fast ease-standard"
              />
            );
          })}

          {/* The latest value on its cap */}
          {highlightLast && n > 0 && (
            <text
              x={MARGIN.left + band * (n - 1) + band / 2}
              y={MARGIN.top + plotH - (heights[data[n - 1].key] ?? 0) - 8}
              textAnchor="middle"
              className="fill-fg font-num text-[12px] font-semibold"
              opacity={active === null ? 1 : 0}
            >
              {format(data[n - 1].value)}
            </text>
          )}

          {/* X-axis labels, thinned so they never collide; the last one always shows */}
          {data.map((d, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              (i === n - 1 || n - 1 - i >= labelEvery) && (
                <text
                  key={d.key}
                  x={MARGIN.left + band * i + band / 2}
                  y={MARGIN.top + plotH + 18}
                  textAnchor="middle"
                  className={`font-num text-[11px] tabular-nums ${active === i ? "fill-fg" : "fill-fg-3"}`}
                >
                  {d.short}
                </text>
              )
            ) : null,
          )}
        </svg>
      )}

      {activeDatum && (
        <div
          className="pointer-events-none absolute z-10 animate-fade-in whitespace-nowrap rounded-control border border-line-strong bg-raised px-3 py-2"
          style={{
            left: Math.min(Math.max(tipX, 70), Math.max(width - 70, 70)),
            top: Math.max(tipY - 8, 0),
            transform: "translate(-50%, -100%)",
          }}
        >
          <p className="font-num text-[14px] font-semibold text-fg">
            {format(activeDatum.value)} <span className="font-sans text-[12px] font-normal text-fg-2">{unit}</span>
          </p>
          <p className="text-[12px] text-fg-3">{activeDatum.label}</p>
        </div>
      )}

      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.label}</th>
              <td>
                {format(d.value)} {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
