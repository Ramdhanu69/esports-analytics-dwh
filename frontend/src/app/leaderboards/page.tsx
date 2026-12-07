"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import { apiFetch, PaginatedResult } from "@/lib/api";
import { useGlobalScope } from "@/context/GlobalScopeContext";

interface LeaderboardEntry {
  rank: number;
  player_key: number;
  handle: string;
  role: string;
  country: string;
  rank_tier: string;
  rank_points: number;
  total_matches: number;
  avg_rating: number;
  total_kills: number;
  total_deaths: number;
  total_assists: number;
  kd_ratio: number;
  avg_headshot_rate: number;
}

export default function LeaderboardsPage() {
  const [data, setData] = useState<PaginatedResult<LeaderboardEntry> | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const { selectedGameId, setSelectedGameId, availableGames } = useGlobalScope();
  const gameId = selectedGameId ? String(selectedGameId) : "";
  const setGameId = (value: string) => setSelectedGameId(value ? Number(value) : null);

  // The game can also change from the header, so go back to page 1 here
  useEffect(() => {
    setPage(1);
  }, [selectedGameId]);
  const [role, setRole] = useState("");
  const [tier, setTier] = useState("");
  const [sortBy, setSortBy] = useState("rank_points");

  const fetchLeaderboard = () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: page.toString(),
      page_size: "20",
      sort: sortBy,
    });
    if (gameId) params.append("game_id", gameId);
    if (role) params.append("role", role);
    if (tier) params.append("tier", tier);

    apiFetch<{ data: PaginatedResult<LeaderboardEntry> }>(`/leaderboard?${params.toString()}`)
      .then((res) => setData(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLeaderboard();
  }, [gameId, role, tier, sortBy, page]);

  const handleExport = () => {
    const params = new URLSearchParams();
    if (gameId) params.append("game_id", gameId);
    window.location.href = `/api/v1/exports/leaderboard?${params.toString()}`;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header and Actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Global Leaderboards</h1>
            <p className="text-sm text-muted">Authoritative ranking of competitive players based on rating & points</p>
          </div>
          <button
            onClick={handleExport}
            className="flex items-center space-x-2 rounded border border-hairline bg-surface px-3 py-2 text-xs font-semibold text-foreground hover:border-teal-accent hover:text-teal-accent transition-colors self-start sm:self-auto"
          >
            <span>📥</span>
            <span>Export CSV</span>
          </button>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-surface p-4">
          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Game:</label>
            <select
              value={gameId}
              onChange={(e) => { setGameId(e.target.value); setPage(1); }}
              className="rounded border border-hairline bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="">All Games</option>
              {availableGames.map((g) => (
                <option key={g.game_key} value={g.game_key}>{g.game_name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Role:</label>
            <select
              value={role}
              onChange={(e) => { setRole(e.target.value); setPage(1); }}
              className="rounded border border-hairline bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="">All Roles</option>
              <option value="Duelist">Duelist</option>
              <option value="Initiator">Initiator</option>
              <option value="Controller">Controller</option>
              <option value="Sentinel">Sentinel</option>
              <option value="Entry">Entry</option>
              <option value="Support">Support</option>
              <option value="IGL">IGL</option>
              <option value="AWPer">AWPer</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Tier:</label>
            <select
              value={tier}
              onChange={(e) => { setTier(e.target.value); setPage(1); }}
              className="rounded border border-hairline bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="">All Tiers</option>
              <option value="Challenger">Challenger</option>
              <option value="Master">Master</option>
              <option value="Diamond">Diamond</option>
              <option value="Platinum">Platinum</option>
              <option value="Gold">Gold</option>
              <option value="Silver">Silver</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Sort By:</label>
            <select
              value={sortBy}
              onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
              className="rounded border border-hairline bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="rank_points">Rank Points</option>
              <option value="avg_rating">Average Rating</option>
              <option value="total_kills">Total Kills</option>
              <option value="kd_ratio">K/D Ratio</option>
            </select>
          </div>

          {(gameId || role || tier || sortBy !== "rank_points") && (
            <button
              onClick={() => { setGameId(""); setRole(""); setTier(""); setSortBy("rank_points"); setPage(1); }}
              className="text-xs text-muted hover:text-foreground underline ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-background/50 font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3 text-center">Rank</th>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3 text-right">Points</th>
                <th className="px-4 py-3 text-right">Matches</th>
                <th className="px-4 py-3 text-right">Rating</th>
                <th className="px-4 py-3 text-right">K/D</th>
                <th className="px-4 py-3 text-right">HS %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted">
                    Loading leaderboard records...
                  </td>
                </tr>
              ) : data?.items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted">
                    No players found matching the current filter criteria.
                  </td>
                </tr>
              ) : (
                data?.items.map((p) => (
                  <tr key={p.player_key} className="hover:bg-surface-hover transition-colors">
                    <td className="px-4 py-3 text-center font-mono font-bold text-teal-accent">
                      #{p.rank}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/players?id=${p.player_key}`} className="font-semibold text-foreground hover:text-teal-accent">
                        {p.handle}
                      </Link>
                      <span className="block text-[11px] text-muted">{p.country}</span>
                    </td>
                    <td className="px-4 py-3 text-muted">{p.role}</td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded px-2 py-0.5 text-[10px] font-semibold bg-hairline text-foreground">
                        {p.rank_tier}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-foreground">
                      {Number(p.rank_points || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-muted">
                      {Number(p.total_matches || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-foreground">
                      {Number(p.avg_rating || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-muted">
                      {Number(p.kd_ratio || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-muted">
                      {Number(p.avg_headshot_rate || 0).toFixed(1)}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {data && data.total_pages > 1 && (
          <div className="flex items-center justify-between border-t border-hairline pt-4 text-xs">
            <span className="text-muted">
              Showing page <strong className="text-foreground">{data.page}</strong> of{" "}
              <strong className="text-foreground">{data.total_pages}</strong> ({data.total.toLocaleString()} total players)
            </span>
            <div className="flex space-x-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="rounded border border-hairline px-3 py-1.5 text-muted hover:border-teal-accent hover:text-foreground disabled:opacity-30"
              >
                Previous
              </button>
              <button
                disabled={page >= data.total_pages}
                onClick={() => setPage(page + 1)}
                className="rounded border border-hairline px-3 py-1.5 text-muted hover:border-teal-accent hover:text-foreground disabled:opacity-30"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
