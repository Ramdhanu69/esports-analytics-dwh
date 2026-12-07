"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import { apiFetch } from "@/lib/api";
import { useGlobalScope } from "@/context/GlobalScopeContext";

interface OverviewData {
  total_matches: number;
  total_players: number;
  total_teams: number;
  total_tournaments: number;
  open_alerts: number;
  total_duration_hours: number;
  top_winning_team?: {
    team_name: string;
    wins: number;
  };
  matches_by_game: Array<{
    game_name: string;
    match_count: number;
  }>;
}

export default function OverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const { selectedGameId, setSelectedGameId, availableGames } = useGlobalScope();
  const gameFilter = selectedGameId ? String(selectedGameId) : "";
  const setGameFilter = (value: string) => setSelectedGameId(value ? Number(value) : null);

  useEffect(() => {
    setLoading(true);
    const query = gameFilter ? `?game_id=${gameFilter}` : "";
    apiFetch<{ data: OverviewData }>(`/overview${query}`)
      .then((res) => setData(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [gameFilter]);

  return (
    <AppLayout>
      <div className="space-y-8">
        {/* Page Title & Filter Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Tactical Overview</h1>
            <p className="text-sm text-muted">Core operational KPIs across conformed warehouse dimensions</p>
          </div>

          <div className="flex items-center space-x-3">
            <label className="text-xs font-semibold text-muted">Game Filter:</label>
            <select
              value={gameFilter}
              onChange={(e) => setGameFilter(e.target.value)}
              className="rounded border border-hairline bg-surface px-3 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="">All Games</option>
              {availableGames.map((g) => (
                <option key={g.game_key} value={g.game_key}>{g.game_name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-lg border border-hairline bg-surface p-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Total Matches</span>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
              {loading ? "..." : data?.total_matches.toLocaleString()}
            </p>
            <span className="text-[11px] text-teal-accent">Partitioned facts</span>
          </div>

          <div className="rounded-lg border border-hairline bg-surface p-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Active Players</span>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
              {loading ? "..." : data?.total_players.toLocaleString()}
            </p>
            <span className="text-[11px] text-muted">Conformed dim</span>
          </div>

          <div className="rounded-lg border border-hairline bg-surface p-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Pro Teams</span>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
              {loading ? "..." : data?.total_teams.toLocaleString()}
            </p>
            <span className="text-[11px] text-muted">Conformed dim</span>
          </div>

          <div className="rounded-lg border border-hairline bg-surface p-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Tournaments</span>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
              {loading ? "..." : data?.total_tournaments.toLocaleString()}
            </p>
            <span className="text-[11px] text-muted">Tier S / A / B</span>
          </div>

          <div className="rounded-lg border border-hairline bg-surface p-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Open Alerts</span>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-warning">
              {loading ? "..." : data?.open_alerts.toLocaleString()}
            </p>
            <Link href="/alerts" className="text-[11px] text-amber-warning hover:underline">
              Triage pending →
            </Link>
          </div>

          <div className="rounded-lg border border-hairline bg-surface p-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Duration</span>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
              {loading ? "..." : `${data?.total_duration_hours.toLocaleString()}h`}
            </p>
            <span className="text-[11px] text-muted">Telemetry logged</span>
          </div>
        </div>

        {/* Two-Column Detail Blocks */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Matches by Game Distribution */}
          <div className="rounded-lg border border-hairline bg-surface p-6">
            <h2 className="text-base font-semibold text-foreground mb-4">Matches by Esports Title</h2>
            <div className="space-y-4">
              {loading ? (
                <p className="text-sm text-muted">Loading game breakdown...</p>
              ) : (
                data?.matches_by_game.map((g) => {
                  const pct = data.total_matches > 0 ? (g.match_count / data.total_matches) * 100 : 0;
                  return (
                    <div key={g.game_name} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-foreground">{g.game_name}</span>
                        <span className="font-mono text-muted tabular-nums">
                          {g.match_count.toLocaleString()} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-background overflow-hidden border border-hairline">
                        <div
                          className="h-full bg-teal-accent rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Tactical Highlights */}
          <div className="rounded-lg border border-hairline bg-surface p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-foreground mb-2">Tactical Summary</h2>
              <p className="text-sm text-muted leading-relaxed mb-4">
                The analytics cluster contains 6,000 matches partitioned across 24 monthly intervals. Materialized views
                provide sub-millisecond query latency for high-frequency leaderboards and map win-rate analytics.
              </p>
              {data?.top_winning_team && (
                <div className="rounded border border-hairline bg-background p-3 mb-4">
                  <span className="text-xs text-muted block">Dominant Match Franchise:</span>
                  <span className="text-sm font-bold text-teal-accent">
                    {data.top_winning_team.team_name}
                  </span>
                  <span className="text-xs text-muted font-mono ml-2">
                    ({data.top_winning_team.wins.toLocaleString()} match victories)
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-hairline text-xs">
              <Link href="/leaderboards" className="rounded border border-hairline px-3 py-1.5 text-muted hover:border-teal-accent hover:text-foreground">
                View Leaderboards →
              </Link>
              <Link href="/teams" className="rounded border border-hairline px-3 py-1.5 text-muted hover:border-teal-accent hover:text-foreground">
                Compare Teams →
              </Link>
              <Link href="/time-analysis" className="rounded border border-hairline px-3 py-1.5 text-muted hover:border-teal-accent hover:text-foreground">
                Time Series →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
