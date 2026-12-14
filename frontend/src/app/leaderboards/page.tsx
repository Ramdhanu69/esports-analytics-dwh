"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PaginatedResult } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import { fmtDec, fmtInt, fmtPct } from "@/lib/format";
import { FilterBar, PageHeader, Panel } from "@/components/ui/layout";
import { Select, buttonClass } from "@/components/ui/controls";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pagination, table, TableSkeleton } from "@/components/ui/table";
import { DownloadIcon } from "@/components/icons";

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
  kd_ratio: number;
  avg_headshot_rate: number;
}

const ROLES = ["Duelist", "Initiator", "Controller", "Sentinel", "Entry", "Support", "IGL", "AWPer"];
const TIERS = ["Challenger", "Master", "Diamond", "Platinum", "Gold", "Silver"];
const SORTS: { value: string; label: string }[] = [
  { value: "rank_points", label: "Rank points" },
  { value: "avg_rating", label: "Average rating" },
  { value: "total_kills", label: "Total kills" },
  { value: "kd_ratio", label: "K/D ratio" },
];

export default function LeaderboardsPage() {
  const { selectedGameId, availableGames } = useGlobalScope();
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [tier, setTier] = useState("");
  const [sortBy, setSortBy] = useState("rank_points");

  // Any filter change, including the game in the top bar, starts again at page 1
  useEffect(() => setPage(1), [selectedGameId, role, tier, sortBy]);

  const params = new URLSearchParams({ page: String(page), page_size: "20", sort: sortBy });
  if (selectedGameId) params.set("game_id", String(selectedGameId));
  if (role) params.set("role", role);
  if (tier) params.set("tier", tier);
  const board = useApi<PaginatedResult<LeaderboardEntry>>(`/leaderboard?${params.toString()}`);

  const items = board.data?.items ?? [];
  // With no rows on screen, a reload or a failure must not read as "no results"
  const loading = !items.length && board.loading;
  const failed = !items.length && Boolean(board.error);
  const gameName = availableGames.find((g) => g.game_key === selectedGameId)?.game_name ?? "all games";
  const sortLabel = SORTS.find((s) => s.value === sortBy)!.label.toLowerCase();
  const filtered = role || tier || sortBy !== "rank_points";

  const exportCsv = () => {
    const q = new URLSearchParams();
    if (selectedGameId) q.set("game_id", String(selectedGameId));
    window.location.href = `/api/v1/exports/leaderboard?${q.toString()}`;
  };

  const sortedCol = (col: string) => (col === sortBy ? "text-fg" : "text-fg-2");

  return (
    <div className="route-enter space-y-6">
      <PageHeader
        title="Leaderboards"
        description={
          board.data && !loading && !failed
            ? `${fmtInt(board.data.total)} players ranked by ${sortLabel}, ${gameName}`
            : `Players ranked by ${sortLabel}, ${gameName}`
        }
        actions={
          <button type="button" onClick={exportCsv} className={buttonClass("secondary")}>
            <DownloadIcon size={14} />
            Export CSV
          </button>
        }
      />

      <FilterBar>
        <Select label="Role" showLabel value={role} onChange={(e) => setRole(e.target.value)} className="w-40">
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
        <Select label="Tier" showLabel value={tier} onChange={(e) => setTier(e.target.value)} className="w-40">
          <option value="">All tiers</option>
          {TIERS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        <Select label="Sort by" showLabel value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="w-44">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
        {filtered && (
          <button
            type="button"
            onClick={() => {
              setRole("");
              setTier("");
              setSortBy("rank_points");
            }}
            className={buttonClass("ghost")}
          >
            Reset filters
          </button>
        )}
      </FilterBar>

      <Panel bodyClassName="p-0">
        {failed ? (
          <ErrorState what="the leaderboard" message={board.error} onRetry={board.retry} className="px-5" />
        ) : loading ? (
          <TableSkeleton rows={12} cols={8} />
        ) : items.length === 0 ? (
          <EmptyState title="No players match these filters" className="px-5">
            Clear the role or tier filter to see more players.
          </EmptyState>
        ) : (
          <>
            <div className={`${table.wrap} transition-opacity duration-base ease-standard ${board.busy ? "opacity-50" : ""}`}>
              <table className={table.table}>
                <thead>
                  <tr className={table.headRow}>
                    <th className={`${table.thNum} w-14`}>Rank</th>
                    <th className={table.th}>Player</th>
                    <th className={table.th}>Country</th>
                    <th className={table.th}>Role</th>
                    <th className={table.th}>Tier</th>
                    <th className={table.thNum}>Points</th>
                    <th className={table.thNum}>Matches</th>
                    <th className={table.thNum}>Rating</th>
                    <th className={table.thNum}>K/D</th>
                    <th className={table.thNum}>Headshots</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => (
                    <tr key={p.player_key} className={table.row}>
                      <td className={`${table.num} ${p.rank === 1 ? "text-signal" : "text-fg-2"}`}>{fmtInt(p.rank)}</td>
                      <td className={table.tdMain}>
                        <Link
                          href={`/players/${p.player_key}`}
                          className="font-medium text-fg transition-colors duration-fast ease-standard hover:text-accent-ink"
                        >
                          {p.handle}
                        </Link>
                      </td>
                      <td className={table.td}>{p.country}</td>
                      <td className={table.td}>{p.role}</td>
                      <td className={table.td}>{p.rank_tier}</td>
                      <td className={`${table.num} ${sortedCol("rank_points")}`}>{fmtInt(p.rank_points)}</td>
                      <td className={`${table.num} text-fg-2`}>{fmtInt(p.total_matches)}</td>
                      <td className={`${table.num} ${sortedCol("avg_rating")}`}>{fmtDec(p.avg_rating)}</td>
                      <td className={`${table.num} ${sortedCol("kd_ratio")}`}>{fmtDec(p.kd_ratio)}</td>
                      <td className={`${table.num} text-fg-2`}>{fmtPct(p.avg_headshot_rate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {board.data && (
              <Pagination
                page={board.data.page}
                totalPages={board.data.total_pages}
                total={board.data.total}
                noun="players"
                onChange={setPage}
              />
            )}
          </>
        )}
      </Panel>
    </div>
  );
}
