"use client";

import React, { useState } from "react";
import { InfoIcon, TableIcon, DownloadIcon } from "@/components/icons";

interface TrendPoint {
  match_id: number;
  match_ts: string;
  match_rating: number;
  moving_avg_rating?: number;
  kills?: number;
  deaths?: number;
}

interface RatingHistoryChartProps {
  data: TrendPoint[];
  range: string;
  onRangeChange: (newRange: string) => void;
  loading?: boolean;
}

export default function RatingHistoryChart({
  data,
  range,
  onRangeChange,
  loading = false,
}: RatingHistoryChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  // SVG dimensions
  const width = 760;
  const height = 240;
  const padding = { top: 20, right: 30, bottom: 35, left: 45 };

  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  // Compute min/max ratings
  const ratings = data.map((d) => Number(d.match_rating || d.moving_avg_rating || 1.0));
  const minVal = ratings.length > 0 ? Math.max(0.5, Math.floor(Math.min(...ratings) * 10) / 10 - 0.1) : 0.8;
  const maxVal = ratings.length > 0 ? Math.ceil(Math.max(...ratings) * 10) / 10 + 0.1 : 1.6;
  const valRange = maxVal - minVal || 1.0;

  // Coordinate scaling
  const getX = (idx: number) => {
    if (data.length <= 1) return padding.left + chartW / 2;
    return padding.left + (idx / (data.length - 1)) * chartW;
  };

  const getY = (val: number) => {
    return padding.top + chartH - ((val - minVal) / valRange) * chartH;
  };

  // Generate SVG path points
  const points = data.map((d, i) => ({
    x: getX(i),
    y: getY(Number(d.match_rating || d.moving_avg_rating || 1.0)),
    data: d,
  }));

  const linePath = points.length > 0
    ? points.reduce((acc, pt, i) => `${acc} ${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`, "")
    : "";

  const areaPath = points.length > 0
    ? `${linePath} L ${points[points.length - 1].x.toFixed(1)},${(padding.top + chartH).toFixed(1)} L ${points[0].x.toFixed(1)},${(padding.top + chartH).toFixed(1)} Z`
    : "";

  // Y-axis ticks (4 ticks)
  const yTicks = [0, 0.33, 0.66, 1].map((pct) => minVal + pct * valRange);

  // X-axis label ticks (up to 5 evenly spaced dates)
  const xTickIndices = data.length > 1
    ? [0, Math.floor(data.length * 0.25), Math.floor(data.length * 0.5), Math.floor(data.length * 0.75), data.length - 1]
    : [0];

  const handleExportCsv = () => {
    if (data.length === 0) return;
    const header = "Date,Match_ID,Match_Rating,Moving_Avg,Kills,Deaths\n";
    const rows = data.map((d) => `${d.match_ts},${d.match_id},${d.match_rating},${d.moving_avg_rating || ""},${d.kills || ""},${d.deaths || ""}`).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rating_history_${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-lg border border-hairline bg-surface p-5 flex flex-col justify-between">
      {/* Chart Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
        <div className="flex items-center space-x-2">
          <h2 className="text-sm font-bold tracking-tight text-foreground uppercase">Rating history</h2>
          <div className="group relative cursor-pointer" tabIndex={0} aria-label="Rating calculation information">
            <InfoIcon className="h-4 w-4 text-muted hover:text-foreground" />
            <div className="absolute left-0 bottom-full mb-2 hidden group-hover:block group-focus:block w-64 rounded bg-surfaceElevated border border-hairline p-2 text-[11px] text-foreground shadow-lg z-20">
              Composite mean performance rating evaluated across match rounds, damage output, and objective engagement.
            </div>
          </div>
          {data.length > 0 && (
            <span className="text-[11px] font-mono text-muted">
              (n={data.length} matches)
            </span>
          )}
        </div>

        {/* Range Selector & Action Buttons */}
        <div className="flex items-center space-x-2">
          <div className="flex rounded border border-hairline bg-background p-0.5">
            {["7D", "30D", "90D", "1Y"].map((r) => (
              <button
                key={r}
                onClick={() => onRangeChange(r)}
                className={`rounded px-2.5 py-1 text-xs font-mono font-medium transition-colors ${
                  range === r
                    ? "bg-teal-accent text-canvas font-bold"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowTable(!showTable)}
            className={`p-1.5 rounded border border-hairline transition-colors ${
              showTable ? "bg-teal-accent/20 border-teal-accent text-teal-accent" : "bg-surface text-muted hover:text-foreground"
            }`}
            title="Toggle Accessible Tabular View"
            aria-label="Toggle Accessible Tabular View"
          >
            <TableIcon className="h-4 w-4" />
          </button>

          <button
            onClick={handleExportCsv}
            className="p-1.5 rounded border border-hairline bg-surface text-muted hover:text-foreground hover:border-hairline transition-colors"
            title="Export CSV series"
            aria-label="Export CSV series"
          >
            <DownloadIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Display: Chart or Accessible Table */}
      {showTable ? (
        <div className="h-[240px] overflow-y-auto rounded border border-hairline bg-surfaceElevated">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface border-b border-hairline text-muted font-medium sticky top-0">
              <tr>
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Match ID</th>
                <th className="py-2 px-3 text-right">Rating</th>
                <th className="py-2 px-3 text-right">Moving Avg</th>
                <th className="py-2 px-3 text-right">K / D</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline font-mono text-foreground">
              {data.map((d, i) => (
                <tr key={i} className="hover:bg-surface/50">
                  <td className="py-1.5 px-3">{d.match_ts ? new Date(d.match_ts).toLocaleDateString() : "N/A"}</td>
                  <td className="py-1.5 px-3">#{d.match_id}</td>
                  <td className="py-1.5 px-3 text-right text-teal-accent font-bold">{d.match_rating}</td>
                  <td className="py-1.5 px-3 text-right text-muted">{d.moving_avg_rating ?? "—"}</td>
                  <td className="py-1.5 px-3 text-right text-muted">{d.kills ?? "—"} / {d.deaths ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative w-full aspect-[760/240] max-h-[260px]">
          {loading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-surface/80 backdrop-blur-xs">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-accent border-t-transparent" />
            </div>
          )}

          {data.length === 0 && !loading && (
            <div className="flex h-full items-center justify-center text-xs text-muted">
              No rating history points recorded for the selected window.
            </div>
          )}

          {data.length > 0 && (
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-full overflow-visible select-none"
              role="img"
              aria-label="Rating progression chart over time"
            >
              <defs>
                <linearGradient id="tealRatingGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#23D8BE" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#23D8BE" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Gridlines & Y-Axis Ticks */}
              {yTicks.map((val, idx) => {
                const y = getY(val);
                return (
                  <g key={idx}>
                    <line
                      x1={padding.left}
                      y1={y}
                      x2={width - padding.right}
                      y2={y}
                      stroke="#263946"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <text
                      x={padding.left - 8}
                      y={y + 3}
                      fill="#7A93A3"
                      fontSize="10"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      {val.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {/* X-Axis Dates */}
              {xTickIndices.map((idx) => {
                if (!data[idx]) return null;
                const x = getX(idx);
                const d = new Date(data[idx].match_ts);
                const label = `${d.getMonth() + 1}/${d.getDate()}`;
                return (
                  <text
                    key={idx}
                    x={x}
                    y={height - 10}
                    fill="#7A93A3"
                    fontSize="10"
                    textAnchor="middle"
                    fontFamily="monospace"
                  >
                    {label}
                  </text>
                );
              })}

              {/* Gradient Area Fill */}
              {areaPath && (
                <path d={areaPath} fill="url(#tealRatingGradient)" />
              )}

              {/* Trend Line Path */}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#23D8BE"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Interactive Data Points */}
              {points.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredIndex === i ? 5 : 2.5}
                  fill={hoveredIndex === i ? "#23D8BE" : "#071017"}
                  stroke="#23D8BE"
                  strokeWidth={hoveredIndex === i ? "2" : "1.5"}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
              ))}

              {/* Hover Crosshair & Tooltip */}
              {hoveredIndex !== null && points[hoveredIndex] && (
                <g>
                  {/* Vertical line */}
                  <line
                    x1={points[hoveredIndex].x}
                    y1={padding.top}
                    x2={points[hoveredIndex].x}
                    y2={padding.top + chartH}
                    stroke="#385463"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  {/* Floating tooltip box */}
                  <foreignObject
                    x={Math.min(points[hoveredIndex].x - 65, width - padding.right - 130)}
                    y={Math.max(10, points[hoveredIndex].y - 65)}
                    width="130"
                    height="58"
                  >
                    <div className="rounded border border-hairline bg-surfaceElevated p-1.5 shadow-xl text-center pointer-events-none">
                      <div className="text-[10px] text-muted">
                        {new Date(points[hoveredIndex].data.match_ts).toLocaleDateString()}
                      </div>
                      <div className="text-xs font-bold font-mono text-teal-accent">
                        Rating: {points[hoveredIndex].data.match_rating}
                      </div>
                      {points[hoveredIndex].data.moving_avg_rating && (
                        <div className="text-[9px] text-muted">
                          Avg: {points[hoveredIndex].data.moving_avg_rating}
                        </div>
                      )}
                    </div>
                  </foreignObject>
                </g>
              )}
            </svg>
          )}
        </div>
      )}

      {/* Chart Footer with Methodology Note */}
      <div className="mt-3 pt-2 border-t border-hairline flex items-center justify-between text-[11px] text-muted">
        <span>Grain: <code className="text-foreground">fact_player_performance</code></span>
        <span>Standard: ADBMS Conformed Metric</span>
      </div>
    </div>
  );
}
