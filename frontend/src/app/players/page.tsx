"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import { apiFetch, PaginatedResult } from "@/lib/api";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import { SearchIcon, ChevronRightIcon, FilterIcon, XIcon } from "@/components/icons";

interface PlayerSummary {
  player_key: number;
  handle: string;
  real_name: string;
  country: string;
  primary_role: string;
  rank_tier: string;
  rank_points: number;
  is_flagged: boolean;
}

export default function PlayerDirectoryPage() {
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [search, setSearch] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<string>("");
  const { selectedGameId, setSelectedGameId, availableGames } = useGlobalScope();
  const gameFilter = selectedGameId ? String(selectedGameId) : "";
  const setGameFilter = (value: string) => setSelectedGameId(value ? Number(value) : null);

  // The game can also change from the header, so go back to page 1 here
  useEffect(() => {
    setPage(1);
  }, [selectedGameId]);
  const [loading, setLoading] = useState<boolean>(true);

  // Debounce search input by 250ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(handler);
  }, [search]);

  // Fetch players
  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({
      page: page.toString(),
      page_size: "20",
    });
    if (debouncedSearch) params.append("search", debouncedSearch);
    if (roleFilter) params.append("role", roleFilter);
    if (gameFilter) params.append("game_id", gameFilter);

    apiFetch<{ data: PaginatedResult<PlayerSummary> }>(`/players?${params.toString()}`)
      .then((res) => {
        setPlayers(res.data.items || []);
        setTotal(res.data.total || 0);
      })
      .catch((err) => console.error("Error fetching players:", err))
      .finally(() => setLoading(false));
  }, [debouncedSearch, roleFilter, gameFilter, page]);

  const handleResetFilters = () => {
    setSearch("");
    setRoleFilter("");
    setGameFilter("");
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || roleFilter || gameFilter);

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Player Intelligence Directory</h1>
            <p className="text-sm text-muted">
              Discover and scout competitive players across conformed dimensions
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <span className="font-mono text-xs text-teal-accent bg-teal-accent/10 border border-teal-accent/30 px-2.5 py-1 rounded">
              {total.toLocaleString()} Active Profiles
            </span>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-surface p-4">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[200px]">
            <SearchIcon className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input
              type="text"
              placeholder="Search by gamer tag or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded border border-hairline bg-background pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-teal-accent focus:outline-none"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-2.5 text-muted hover:text-foreground"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Role Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Role:</label>
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="rounded border border-hairline bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="">All Roles</option>
              <option value="Duelist">Duelist</option>
              <option value="Initiator">Initiator</option>
              <option value="Controller">Controller</option>
              <option value="Sentinel">Sentinel</option>
              <option value="AWP / Sniper">AWP / Sniper</option>
              <option value="Entry Fragger">Entry Fragger</option>
              <option value="Support">Support</option>
              <option value="In-Game Leader">In-Game Leader</option>
            </select>
          </div>

          {/* Game Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Game:</label>
            <select
              value={gameFilter}
              onChange={(e) => {
                setGameFilter(e.target.value);
                setPage(1);
              }}
              className="rounded border border-hairline bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="">All Games</option>
              {availableGames.map((g) => (
                <option key={g.game_key} value={g.game_key}>{g.game_name}</option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="rounded border border-hairline bg-surfaceElevated px-3 py-1.5 text-xs font-medium text-coral-alert hover:bg-surface transition-colors"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Player Table */}
        <div className="rounded-lg border border-hairline bg-surface p-5 space-y-4">
          <div className="overflow-x-auto rounded border border-hairline">
            <table className="w-full text-left text-xs">
              <thead className="bg-surfaceElevated border-b border-hairline text-muted font-medium">
                <tr>
                  <th className="py-2.5 px-3">Player</th>
                  <th className="py-2.5 px-3">Real Name</th>
                  <th className="py-2.5 px-3">Country</th>
                  <th className="py-2.5 px-3">Primary Role</th>
                  <th className="py-2.5 px-3">Rank Tier</th>
                  <th className="py-2.5 px-3 text-right">Rating Points</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-xs text-muted">
                      Loading player directory...
                    </td>
                  </tr>
                ) : players.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-xs text-muted space-y-2">
                      <p>No players found matching the selected criteria.</p>
                      {hasActiveFilters && (
                        <button
                          onClick={handleResetFilters}
                          className="text-xs text-teal-accent underline hover:text-teal-accent/80"
                        >
                          Clear all filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  players.map((p) => (
                    <tr
                      key={p.player_key}
                      className="hover:bg-surfaceElevated/60 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-semibold text-foreground flex items-center space-x-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded bg-teal-accent/10 border border-teal-accent/30 font-mono text-xs font-bold text-teal-accent">
                          {p.handle.slice(0, 2).toUpperCase()}
                        </div>
                        <Link
                          href={`/players/${p.player_key}`}
                          className="hover:text-teal-accent transition-colors font-bold"
                        >
                          {p.handle}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 text-muted">{p.real_name || "—"}</td>
                      <td className="py-2.5 px-3 text-muted">{p.country || "—"}</td>
                      <td className="py-2.5 px-3">
                        <span className="rounded bg-surfaceElevated border border-hairline px-2 py-0.5 text-[11px] text-foreground">
                          {p.primary_role || "Unassigned"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-teal-accent">
                        {p.rank_tier}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-foreground">
                        {Number(p.rank_points || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {p.is_flagged ? (
                          <span className="rounded bg-coral-alert/10 px-2 py-0.5 text-[10px] font-bold text-coral-alert border border-coral-alert/30">
                            REVIEW
                          </span>
                        ) : (
                          <span className="text-[10px] text-muted font-mono">NORMAL</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <Link
                          href={`/players/${p.player_key}`}
                          className="rounded border border-hairline bg-surface px-2.5 py-1 text-[11px] font-semibold text-foreground hover:border-teal-accent hover:text-teal-accent transition-colors inline-block"
                        >
                          Profile →
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="flex items-center justify-between pt-2 text-xs text-muted">
            <span>
              Showing {players.length > 0 ? (page - 1) * 20 + 1 : 0}–{Math.min(page * 20, total)} of {total} players
            </span>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="rounded border border-hairline bg-surfaceElevated px-2.5 py-1 text-foreground disabled:opacity-40"
              >
                Previous
              </button>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={page * 20 >= total}
                className="rounded border border-hairline bg-surfaceElevated px-2.5 py-1 text-foreground disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
