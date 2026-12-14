"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PaginatedResult } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import { fmtInt } from "@/lib/format";
import { FilterBar, PageHeader, Panel } from "@/components/ui/layout";
import { Select, Tag, TextInput, buttonClass } from "@/components/ui/controls";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pagination, table, TableSkeleton } from "@/components/ui/table";
import { SearchIcon } from "@/components/icons";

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

const ROLES = ["Duelist", "Initiator", "Controller", "Sentinel", "AWP / Sniper", "Entry Fragger", "Support", "In-Game Leader"];

export default function PlayerDirectoryPage() {
  const { selectedGameId, availableGames } = useGlobalScope();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");

  // Search waits for a pause in typing
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => setPage(1), [selectedGameId, query, role]);

  const params = new URLSearchParams({ page: String(page), page_size: "20" });
  if (query) params.set("search", query);
  if (role) params.set("role", role);
  if (selectedGameId) params.set("game_id", String(selectedGameId));
  const players = useApi<PaginatedResult<PlayerSummary>>(`/players?${params.toString()}`);

  const items = players.data?.items ?? [];
  // With no rows on screen, a reload or a failure must not read as "no results"
  const loading = !items.length && players.loading;
  const failed = !items.length && Boolean(players.error);
  const gameName = availableGames.find((g) => g.game_key === selectedGameId)?.game_name ?? "all games";
  const filtered = Boolean(search || role);
  const reset = () => {
    setSearch("");
    setRole("");
  };

  return (
    <div className="route-enter space-y-6">
      <PageHeader
        title="Players"
        description={
          players.data && !loading && !failed ? `${fmtInt(players.data.total)} players, ${gameName}` : `Players, ${gameName}`
        }
      />

      <FilterBar>
        <TextInput
          label="Search"
          showLabel
          icon={<SearchIcon size={14} />}
          type="search"
          placeholder="Handle or real name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-72"
        />
        <Select label="Role" showLabel value={role} onChange={(e) => setRole(e.target.value)} className="w-44">
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
        {filtered && (
          <button type="button" onClick={reset} className={buttonClass("ghost")}>
            Reset filters
          </button>
        )}
      </FilterBar>

      <Panel bodyClassName="p-0">
        {failed ? (
          <ErrorState what="players" message={players.error} onRetry={players.retry} className="px-5" />
        ) : loading ? (
          <TableSkeleton rows={12} cols={6} />
        ) : items.length === 0 ? (
          <EmptyState
            title={query ? `No players match “${query}”` : "No players match these filters"}
            className="px-5"
            action={
              filtered && (
                <button type="button" onClick={reset} className={buttonClass("secondary", "sm")}>
                  Reset filters
                </button>
              )
            }
          />
        ) : (
          <>
            <div className={`${table.wrap} transition-opacity duration-base ease-standard ${players.busy ? "opacity-50" : ""}`}>
              <table className={table.table}>
                <thead>
                  <tr className={table.headRow}>
                    <th className={table.th}>Player</th>
                    <th className={table.th}>Real name</th>
                    <th className={table.th}>Country</th>
                    <th className={table.th}>Role</th>
                    <th className={table.th}>Tier</th>
                    <th className={table.thNum}>Points</th>
                    <th className={table.th}>
                      <span className="sr-only">Review status</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => (
                    <tr key={p.player_key} className={table.row}>
                      <td className={table.tdMain}>
                        <Link
                          href={`/players/${p.player_key}`}
                          className="font-medium text-fg transition-colors duration-fast ease-standard hover:text-accent-ink"
                        >
                          {p.handle}
                        </Link>
                      </td>
                      <td className={table.td}>{p.real_name || "—"}</td>
                      <td className={table.td}>{p.country || "—"}</td>
                      <td className={table.td}>{p.primary_role || "—"}</td>
                      <td className={table.td}>{p.rank_tier || "—"}</td>
                      <td className={table.tdNum}>{fmtInt(p.rank_points)}</td>
                      <td className={table.td}>{p.is_flagged && <Tag tone="warn">Flagged for review</Tag>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {players.data && (
              <Pagination
                page={players.data.page}
                totalPages={players.data.total_pages}
                total={players.data.total}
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
