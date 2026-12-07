"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { XIcon, CheckCircleIcon, AlertTriangleIcon } from "@/components/icons";

interface MatchDetailDrawerProps {
  matchId: number | null;
  onClose: () => void;
}

export default function MatchDetailDrawer({ matchId, onClose }: MatchDetailDrawerProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!matchId) return;

    setLoading(true);
    setError(null);

    apiFetch<{ data: any }>(`/matches/${matchId}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message || "Failed to load match detail"))
      .finally(() => setLoading(false));
  }, [matchId]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (matchId) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [matchId, onClose]);

  if (!matchId) return null;

  const match = data?.match;
  const perfs: any[] = data?.performances || [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-canvas/80 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      {/* Backdrop click */}
      <div className="flex-1 cursor-pointer" onClick={onClose} aria-hidden="true" />

      {/* Drawer content */}
      <div className="w-full max-w-2xl h-full bg-surface border-l border-hairline flex flex-col shadow-2xl overflow-hidden animate-slide-left">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4 bg-surfaceElevated">
          <div>
            <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-teal-accent">
              Match Intelligence #{matchId}
            </span>
            <h2 id="drawer-title" className="text-lg font-bold text-foreground">
              {match ? `${match.team_a_name} vs ${match.team_b_name}` : "Loading Match Details..."}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1.5 text-muted hover:text-foreground hover:bg-surface border border-transparent hover:border-hairline transition-colors"
            aria-label="Close match detail drawer"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading && (
            <div className="flex h-64 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-accent border-t-transparent" />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-coral-alert/30 bg-coral-alert/10 p-4 text-xs text-coral-alert flex items-center space-x-2">
              <AlertTriangleIcon className="h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {match && !loading && (
            <>
              {/* Match Score & Metadata Summary */}
              <div className="rounded-lg border border-hairline bg-surfaceElevated p-4">
                <div className="grid grid-cols-3 items-center text-center">
                  <div className="text-left">
                    <span className="text-xs text-muted block">{match.team_a_name}</span>
                    <span className={`text-2xl font-bold font-mono ${match.winning_team_key === match.team_a_key ? "text-teal-accent" : "text-foreground"}`}>
                      {match.team_a_score}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface border border-hairline text-muted">
                      {match.stage || "Regular Stage"}
                    </span>
                    <p className="mt-1 text-xs text-muted">
                      {match.duration_min ? `${match.duration_min} min` : "Standard Duration"}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-muted block">{match.team_b_name}</span>
                    <span className={`text-2xl font-bold font-mono ${match.winning_team_key === match.team_b_key ? "text-teal-accent" : "text-foreground"}`}>
                      {match.team_b_score}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center justify-between text-xs text-muted">
                  <span>Tournament: <strong className="text-foreground">{match.tournament_name}</strong></span>
                  <span>Map: <strong className="text-teal-accent">{match.map_name}</strong></span>
                  <span>Date: <strong className="text-foreground">{match.match_ts ? new Date(match.match_ts).toLocaleDateString() : "N/A"}</strong></span>
                </div>
              </div>

              {/* Participants Roster Table */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">
                  Participant Performance Telemetry ({perfs.length} Players)
                </h3>
                <div className="overflow-x-auto rounded-lg border border-hairline">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surfaceElevated border-b border-hairline text-muted font-medium">
                      <tr>
                        <th className="py-2.5 px-3">Player</th>
                        <th className="py-2.5 px-3">Team</th>
                        <th className="py-2.5 px-3 text-right">K/D/A</th>
                        <th className="py-2.5 px-3 text-right">K/D</th>
                        <th className="py-2.5 px-3 text-right">HS %</th>
                        <th className="py-2.5 px-3 text-right">Damage</th>
                        <th className="py-2.5 px-3 text-right">Rating</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {perfs.map((p) => (
                        <tr key={p.performance_id} className="hover:bg-surfaceElevated/50 transition-colors">
                          <td className="py-2 px-3 font-semibold text-foreground flex items-center space-x-1.5">
                            <span>{p.handle}</span>
                            {p.is_mvp && (
                              <span className="rounded bg-amber-warning/20 px-1 py-0.2 text-[9px] font-bold text-amber-warning border border-amber-warning/30">
                                MVP
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-muted">{p.team_name}</td>
                          <td className="py-2 px-3 text-right font-mono text-muted">
                            {p.kills}/{p.deaths}/{p.assists}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold text-foreground">
                            {p.kd_ratio}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-muted">
                            {p.headshot_rate}%
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-muted">
                            {p.damage?.toLocaleString()}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-teal-accent">
                            {p.match_rating}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Data Provenance Notice */}
              <div className="rounded border border-hairline bg-surface/50 p-3 text-[11px] text-muted flex items-center justify-between">
                <span>Verified Fact Grain: <code className="text-teal-accent">fact_match</code> &amp; <code className="text-teal-accent">fact_player_performance</code></span>
                <span className="font-mono">Origin: SYNTHETIC_DEMO</span>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-hairline px-6 py-3 bg-surfaceElevated flex justify-end">
          <button
            onClick={onClose}
            className="rounded border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:bg-surfaceElevated transition-colors"
          >
            Close Drawer
          </button>
        </div>
      </div>
    </div>
  );
}
