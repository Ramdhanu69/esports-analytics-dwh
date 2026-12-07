"use client";

import React, { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { apiFetch } from "@/lib/api";
import { useGlobalScope } from "@/context/GlobalScopeContext";

export default function TimeAnalysisPage() {
  const [bucket, setBucket] = useState<string>("month");
  const { selectedGameId, setSelectedGameId, availableGames } = useGlobalScope();
  const gameId = selectedGameId ? String(selectedGameId) : "";
  const setGameId = (value: string) => setSelectedGameId(value ? Number(value) : null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ bucket });
    if (gameId) params.append("game_id", gameId);

    apiFetch<{ data: any[] }>(`/time-analysis?${params.toString()}`)
      .then((res) => setTimeline(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [bucket, gameId]);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Temporal Time Analysis</h1>
            <p className="text-sm text-muted">Aggregated activity roll-ups across day, week, month, quarter, and year buckets</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-2">
              <label className="text-xs font-semibold text-muted">Game:</label>
              <select
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                className="rounded border border-hairline bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
              >
                <option value="">All Games</option>
                {availableGames.map((g) => (
                  <option key={g.game_key} value={g.game_key}>{g.game_name}</option>
                ))}
              </select>
            </div>

            <div className="flex rounded border border-hairline bg-surface p-1 text-xs">
              {["day", "week", "month", "quarter", "year"].map((b) => (
                <button
                  key={b}
                  onClick={() => setBucket(b)}
                  className={`rounded px-3 py-1 font-semibold uppercase tracking-wider transition-colors ${
                    bucket === b ? "bg-teal-accent text-background" : "text-muted hover:text-foreground"
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Visual Trend Chart (Bar Visualization) */}
        <div className="rounded-lg border border-hairline bg-surface p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4">
            Match Volume Timeline ({bucket} aggregation)
          </h2>
          {loading ? (
            <p className="text-xs text-muted">Loading timeline metrics...</p>
          ) : timeline.length === 0 ? (
            <p className="text-xs text-muted">No timeline data available.</p>
          ) : (
            <div className="overflow-x-auto">
              <div className="flex items-end space-x-3 h-48 pt-6 pb-2">
                {timeline.map((item) => {
                  const maxMatches = Math.max(...timeline.map((t) => t.total_matches), 1);
                  const height = Math.max((item.total_matches / maxMatches) * 140, 8);
                  return (
                    <div key={item.time_bucket} className="flex flex-col items-center flex-1 min-w-[36px]" title={`${item.time_bucket}: ${item.total_matches} matches`}>
                      <span className="text-[10px] font-mono text-teal-accent font-semibold mb-1 tabular-nums">
                        {item.total_matches}
                      </span>
                      <div
                        className="w-full bg-teal-accent/70 hover:bg-teal-accent rounded-t transition-all"
                        style={{ height: `${height}px` }}
                      />
                      <span className="text-[10px] font-mono text-muted mt-2 whitespace-nowrap">
                        {item.time_bucket}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Detailed Timeline Data Table */}
        <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-background/50 font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">Time Bucket</th>
                <th className="px-4 py-3 text-right">Total Matches</th>
                <th className="px-4 py-3 text-right">Active Tournaments</th>
                <th className="px-4 py-3 text-right">Avg Match Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {timeline.map((row) => (
                <tr key={row.time_bucket} className="hover:bg-surface-hover">
                  <td className="px-4 py-3 font-mono font-bold text-foreground">{row.time_bucket}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-teal-accent tabular-nums">
                    {row.total_matches.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-muted tabular-nums">
                    {row.active_tournaments}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-muted tabular-nums">
                    {row.avg_duration_min} min
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
