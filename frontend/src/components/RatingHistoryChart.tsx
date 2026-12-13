"use client";

import React, { useMemo, useState } from "react";
import { DownloadIcon, TableIcon } from "@/components/icons";
import { Panel } from "@/components/ui/layout";
import { Segmented } from "@/components/ui/Segmented";
import { EmptyState, Skeleton } from "@/components/ui/states";
import { table } from "@/components/ui/table";
import { useElementWidth } from "@/components/charts/shared";
import { fmtDate, fmtDayMonth, fmtDec, fmtInt } from "@/lib/format";

export interface TrendPoint {
  match_id: number;
  match_ts: string;
  match_rating: number;
  moving_avg_rating?: number | null;
  kills?: number;
  deaths?: number;
}

export type TrendRange = "7D" | "30D" | "90D" | "1Y";

const RANGES: { value: TrendRange; label: string }[] = [
  { value: "7D", label: "7D" },
  { value: "30D", label: "30D" },
  { value: "90D", label: "90D" },
  { value: "1Y", label: "1Y" },
];

const PLOT_H = 240;
const M = { top: 16, right: 16, bottom: 28, left: 40 };
const BASELINE = 1;

/**
 * The player's rating over their matches: each match as a quiet neutral line, the 5-match
 * average in cobalt with a faint wash, a dashed 1.00 reference, and the latest match in lime.
 * Lines draw in on first data and on every range change. Pointer or arrow keys move a
 * crosshair that reads both series. The table view and CSV export carry every value.
 */
export default function RatingHistoryChart({
  data,
  range,
  onRangeChange,
  loading = false,
  busy = false,
}: {
  data: TrendPoint[];
  range: TrendRange;
  onRangeChange: (range: TrendRange) => void;
  loading?: boolean;
  busy?: boolean;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const n = data.length;
  const rating = (d: TrendPoint) => Number(d.match_rating);
  const average = (d: TrendPoint) => (d.moving_avg_rating == null ? null : Number(d.moving_avg_rating));

  // Y domain in 0.1 steps around both series, always including the 1.00 reference
  const { lo, hi, ticks } = useMemo(() => {
    const values = data.flatMap((d) => [rating(d), average(d) ?? rating(d)]).filter(Number.isFinite);
    const min = Math.min(BASELINE, ...values);
    const max = Math.max(BASELINE, ...values);
    const lo = Math.floor((min - 0.02) * 10) / 10;
    const hi = Math.ceil((max + 0.02) * 10) / 10;
    const step = hi - lo > 0.8 ? 0.2 : 0.1;
    const ticks: number[] = [];
    for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(+v.toFixed(2));
    return { lo, hi, ticks };
  }, [data]);

  const plotW = Math.max(0, width - M.left - M.right);
  const x = (i: number) => M.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => M.top + PLOT_H - ((v - lo) / (hi - lo || 1)) * PLOT_H;

  const ratingPath = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(rating(d)).toFixed(1)}`).join(" ");
  const avgPoints = data.map((d, i) => ({ i, v: average(d) })).filter((p): p is { i: number; v: number } => p.v !== null);
  const avgPath = avgPoints.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const avgArea =
    avgPoints.length > 1
      ? `${avgPath} L${x(avgPoints[avgPoints.length - 1].i).toFixed(1)},${M.top + PLOT_H} L${x(avgPoints[0].i).toFixed(1)},${M.top + PLOT_H} Z`
      : "";

  const xTicks = n > 1 ? Array.from(new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (n - 1))))) : [0];

  // Lines redraw whenever the range or the data under it changes
  const drawKey = `${range}-${n}-${data[0]?.match_id ?? ""}`;

  const pick = (clientX: number, rect: DOMRect) => {
    if (!n) return null;
    const rel = (clientX - rect.left - M.left) / Math.max(plotW, 1);
    return Math.min(n - 1, Math.max(0, Math.round(rel * (n - 1))));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!n) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const step = e.key === "ArrowRight" ? 1 : -1;
      setActive((i) => (i === null ? n - 1 : Math.min(n - 1, Math.max(0, i + step))));
    } else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n - 1);
  };

  const exportCsv = () => {
    if (!n) return;
    const header = "date,match_id,match_rating,five_match_average,kills,deaths\n";
    const rows = data
      .map((d) => [d.match_ts, d.match_id, d.match_rating, d.moving_avg_rating ?? "", d.kills ?? "", d.deaths ?? ""].join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([header + rows], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `rating-history-${range.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const iconButton =
    "inline-flex h-7 w-7 items-center justify-center rounded-control border border-line text-fg-2 transition-colors duration-fast ease-standard hover:border-line-strong hover:text-fg disabled:opacity-40";

  const last = n ? data[n - 1] : null;
  const activePoint = active !== null ? data[active] : null;

  return (
    <Panel
      title="Rating history"
      description={n ? `${fmtInt(n)} matches, latest ${fmtDate(last!.match_ts)}` : "Match rating and 5-match average"}
      actions={
        <>
          <Segmented label="Range" options={RANGES} value={range} onChange={onRangeChange} size="sm" />
          <button
            type="button"
            onClick={() => setShowTable((s) => !s)}
            aria-pressed={showTable}
            aria-label="Show as table"
            title="Show as table"
            className={`${iconButton} ${showTable ? "border-line-strong bg-raised text-fg" : ""}`}
          >
            <TableIcon size={14} />
          </button>
          <button type="button" onClick={exportCsv} disabled={!n} aria-label="Download CSV" title="Download CSV" className={iconButton}>
            <DownloadIcon size={14} />
          </button>
        </>
      }
    >
      {/* Legend: two series, keyed by a short stroke like the marks */}
      <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-fg-2">
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-4 rounded-full bg-fg-3" aria-hidden="true" />
          Match rating
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-4 rounded-full bg-accent-bright" aria-hidden="true" />
          5-match average
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
          Latest match
        </span>
      </div>

      {/* Always mounted, so its width is known before the first data arrives */}
      <div ref={ref}>
        {showTable ? (
          <div className="h-[284px] overflow-y-auto rounded-control border border-line">
            <table className={table.table}>
              <thead className="sticky top-0 bg-panel">
                <tr className={table.headRow}>
                  <th className={table.th}>Date</th>
                  <th className={table.thNum}>Rating</th>
                  <th className={table.thNum}>5-match average</th>
                  <th className={table.thNum}>Kills</th>
                  <th className={table.thNum}>Deaths</th>
                </tr>
              </thead>
              <tbody>
                {[...data].reverse().map((d) => (
                  <tr key={d.match_id} className={table.row}>
                    <td className={table.td}>{fmtDate(d.match_ts)}</td>
                    <td className={table.tdNum}>{fmtDec(d.match_rating)}</td>
                    <td className={table.tdNum}>{d.moving_avg_rating == null ? "—" : fmtDec(d.moving_avg_rating)}</td>
                    <td className={table.tdNum}>{d.kills ?? "—"}</td>
                    <td className={table.tdNum}>{d.deaths ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : loading && !n ? (
          <Skeleton className="h-[284px] w-full" />
        ) : !n ? (
          <div className="flex h-[284px] items-center">
            <EmptyState title="No matches in this range">Choose a longer range to see more of this player&apos;s history.</EmptyState>
          </div>
        ) : (
          <div
            className={`relative transition-opacity duration-base ease-standard ${busy ? "opacity-50" : ""}`}
            style={{ height: PLOT_H + M.top + M.bottom }}
          >
            {width > 0 && (
              <svg
                width={width}
                height={PLOT_H + M.top + M.bottom}
                role="img"
                aria-label={`Rating history, ${n} matches. Latest rating ${fmtDec(last!.match_rating)}. Use the arrow keys to read each match.`}
                tabIndex={0}
                onKeyDown={onKeyDown}
                onFocus={() => setActive((i) => i ?? n - 1)}
                onBlur={() => setActive(null)}
                onPointerMove={(e) => setActive(pick(e.clientX, e.currentTarget.getBoundingClientRect()))}
                onPointerLeave={() => setActive(null)}
                className="block rounded-[4px] outline-offset-4"
              >
                {ticks.map((t) => (
                  <g key={t}>
                    <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke="var(--c-line)" />
                    <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-fg-3 font-num text-[11px] tabular-nums">
                      {t.toFixed(1)}
                    </text>
                  </g>
                ))}

                {xTicks.map((i) => (
                  <text
                    key={i}
                    x={x(i)}
                    y={M.top + PLOT_H + 18}
                    textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
                    className="fill-fg-3 font-num text-[11px] tabular-nums"
                  >
                    {fmtDayMonth(data[i].match_ts)}
                  </text>
                ))}

                {/* Reference line: over the wash, under the lines, named with its value */}
                <defs>
                  <linearGradient id="rating-wash" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--c-accent-bright)" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="var(--c-accent-bright)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <g key={`area-${drawKey}`} className="chart-fade">
                  {avgArea && <path d={avgArea} fill="url(#rating-wash)" />}
                </g>
                <line
                  x1={M.left}
                  x2={width - M.right}
                  y1={y(BASELINE)}
                  y2={y(BASELINE)}
                  stroke="var(--c-fg-2)"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                  opacity={0.7}
                />
                <text x={width - M.right} y={y(BASELINE) - 6} textAnchor="end" className="fill-fg-2 text-[11px]">
                  Baseline 1.00
                </text>

                <path
                  key={`rating-${drawKey}`}
                  d={ratingPath}
                  pathLength={1}
                  fill="none"
                  stroke="var(--c-fg-3)"
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity={0.8}
                  className="chart-line-draw"
                />
                {avgPath && (
                  <path
                    key={`avg-${drawKey}`}
                    d={avgPath}
                    pathLength={1}
                    fill="none"
                    stroke="var(--c-accent-bright)"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    className="chart-line-draw"
                  />
                )}

                {/* Crosshair and markers for the active match */}
                {active !== null && activePoint && (
                  <g pointerEvents="none">
                    <line x1={x(active)} x2={x(active)} y1={M.top} y2={M.top + PLOT_H} stroke="var(--c-line-strong)" />
                    {average(activePoint) !== null && (
                      <circle cx={x(active)} cy={y(average(activePoint)!)} r={4} fill="var(--c-accent-bright)" stroke="var(--c-panel)" strokeWidth={2} />
                    )}
                    <circle cx={x(active)} cy={y(rating(activePoint))} r={4} fill="var(--c-fg)" stroke="var(--c-panel)" strokeWidth={2} />
                  </g>
                )}

                {/* The latest match, in lime, with its value */}
                <g key={`last-${drawKey}`} className="chart-fade" style={{ animationDelay: "450ms" }}>
                  <circle cx={x(n - 1)} cy={y(rating(last!))} r={5} fill="var(--c-signal)" stroke="var(--c-panel)" strokeWidth={2} />
                  <text
                    x={x(n - 1) - 10}
                    y={y(rating(last!)) - 10}
                    textAnchor="end"
                    stroke="var(--c-panel)"
                    strokeWidth={4}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    className="fill-fg font-num text-[12px] font-semibold"
                    opacity={active === null ? 1 : 0}
                  >
                    {fmtDec(last!.match_rating)}
                  </text>
                </g>
              </svg>
            )}

            {activePoint && active !== null && (
              <div
                className="pointer-events-none absolute z-10 min-w-[168px] animate-fade-in rounded-control border border-line-strong bg-raised px-3 py-2"
                style={
                  x(active) > width - 200
                    ? { left: x(active) - 12, top: M.top, transform: "translateX(-100%)" }
                    : { left: x(active) + 12, top: M.top }
                }
              >
                <p className="text-[12px] text-fg-3">{fmtDate(activePoint.match_ts)}</p>
                <p className="mt-1 flex items-center gap-2 text-[12px] text-fg-2">
                  <span className="h-0.5 w-3 rounded-full bg-fg-3" aria-hidden="true" />
                  <span className="font-num text-[14px] font-semibold text-fg">{fmtDec(activePoint.match_rating)}</span>
                  Rating
                </p>
                {average(activePoint) !== null && (
                  <p className="flex items-center gap-2 text-[12px] text-fg-2">
                    <span className="h-0.5 w-3 rounded-full bg-accent-bright" aria-hidden="true" />
                    <span className="font-num text-[14px] font-semibold text-fg">{fmtDec(average(activePoint))}</span>
                    5-match average
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
