"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useApi } from "@/lib/useApi";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import { fmtDate, fmtInr, fmtInt } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/layout";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { table, TableSkeleton } from "@/components/ui/table";
import { Meter } from "@/components/ui/Meter";
import { ChevronRightIcon } from "@/components/icons";

interface Tournament {
  tournament_key: number;
  tournament_name: string;
  tier: string | null;
  prize_pool_inr: number | null;
  region: string | null;
  start_date: string | null;
  end_date: string | null;
}

export default function TournamentsPage() {
  const { selectedGameId, availableGames } = useGlobalScope();
  const tournaments = useApi<Tournament[]>(`/tournaments${selectedGameId ? `?game_id=${selectedGameId}` : ""}`);
  const gameName = availableGames.find((g) => g.game_key === selectedGameId)?.game_name;

  // Newest first, so the current season leads
  const rows = useMemo(
    () => [...(tournaments.data ?? [])].sort((a, b) => (b.start_date ?? "").localeCompare(a.start_date ?? "")),
    [tournaments.data],
  );
  const topPrize = Math.max(1, ...rows.map((t) => Number(t.prize_pool_inr ?? 0)));
  const totalPrize = rows.reduce((sum, t) => sum + Number(t.prize_pool_inr ?? 0), 0);

  return (
    <div className="route-enter space-y-6">
      <PageHeader
        title="Tournaments"
        description={
          tournaments.data
            ? `${fmtInt(rows.length)} tournaments${gameName ? ` in ${gameName}` : ""}, ${fmtInr(totalPrize)} in prize money`
            : "Every tournament, with its stages and matches"
        }
      />

      <Panel bodyClassName="p-0">
        {tournaments.error && !tournaments.data ? (
          <ErrorState what="tournaments" message={tournaments.error} onRetry={tournaments.retry} className="px-5" />
        ) : tournaments.initialLoading ? (
          <TableSkeleton rows={8} cols={5} />
        ) : !rows.length ? (
          <EmptyState title={gameName ? `No tournaments in ${gameName}` : "No tournaments yet"} className="px-5">
            {gameName ? "Choose All games in the top bar to see every tournament." : undefined}
          </EmptyState>
        ) : (
          <div className={`${table.wrap} transition-opacity duration-base ease-standard ${tournaments.busy ? "opacity-50" : ""}`}>
            <table className={table.table}>
              <thead>
                <tr className={table.headRow}>
                  <th className={table.th}>Tournament</th>
                  <th className={table.th}>Tier</th>
                  <th className={table.th}>Region</th>
                  <th className={table.th}>Dates</th>
                  <th className={table.thNum}>Prize pool</th>
                  <th className={table.th}>
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.tournament_key} className={`${table.row} group`}>
                    <td className={table.tdMain}>
                      <Link
                        href={`/tournaments/${t.tournament_key}`}
                        className="transition-colors duration-fast ease-standard hover:text-accent-ink"
                      >
                        {t.tournament_name}
                      </Link>
                    </td>
                    <td className={table.td}>{t.tier ? `Tier ${t.tier}` : "—"}</td>
                    <td className={table.td}>{t.region ?? "—"}</td>
                    <td className={table.td}>
                      {fmtDate(t.start_date)} to {fmtDate(t.end_date)}
                    </td>
                    <td className={`${table.num} text-fg`}>
                      <span className="inline-flex items-center justify-end gap-3">
                        <Meter value={Number(t.prize_pool_inr ?? 0)} max={topPrize} className="w-16" />
                        <span className="min-w-[112px]">{t.prize_pool_inr ? fmtInr(t.prize_pool_inr) : "—"}</span>
                      </span>
                    </td>
                    <td className={`${table.td} w-10`}>
                      <Link
                        href={`/tournaments/${t.tournament_key}`}
                        tabIndex={-1}
                        aria-hidden="true"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-control text-fg-3 transition-colors duration-fast ease-standard group-hover:text-fg"
                      >
                        <ChevronRightIcon size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
