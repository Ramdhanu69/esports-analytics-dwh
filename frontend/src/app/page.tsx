"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import { hasRole, useSession } from "@/components/AppLayout";
import { useApi } from "@/lib/useApi";
import { fmtBucketShort, fmtDec, fmtInt, fmtMonth, fmtSignedPct } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/layout";
import { StatCard } from "@/components/ui/StatCard";
import { Segmented } from "@/components/ui/Segmented";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { buttonClass } from "@/components/ui/controls";
import { BarChart } from "@/components/charts/BarChart";
import { DonutChart } from "@/components/charts/DonutChart";
import { gameColor } from "@/components/charts/shared";

interface OverviewData {
  total_matches: number;
  total_players: number;
  total_teams: number;
  total_tournaments: number;
  open_alerts: number;
  total_duration_hours: number;
  top_winning_team?: { team_name: string; wins: number } | null;
  matches_by_game: { game_name: string; match_count: number }[];
}

interface MonthRow {
  time_bucket: string;
  total_matches: number;
}

type Range = "6" | "12" | "all";
const RANGES: { value: Range; label: string }[] = [
  { value: "6", label: "6 months" },
  { value: "12", label: "12 months" },
  { value: "all", label: "All" },
];

export default function OverviewPage() {
  const user = useSession();
  const { selectedGameId, setSelectedGameId, availableGames } = useGlobalScope();
  const [range, setRange] = useState<Range>("12");

  const gameParam = selectedGameId ? `game_id=${selectedGameId}` : "";
  const overview = useApi<OverviewData>(`/overview${gameParam ? `?${gameParam}` : ""}`);
  const monthly = useApi<MonthRow[]>(`/time-analysis?bucket=month${gameParam ? `&${gameParam}` : ""}`);
  // The donut always shows every game, so it needs the unfiltered figures while a game is selected
  const unfilteredFetch = useApi<OverviewData>(selectedGameId ? "/overview" : null);
  const unfiltered = selectedGameId ? unfilteredFetch.data : overview.data;
  const lastUnfiltered = useRef<OverviewData | undefined>(undefined);
  if (unfiltered) lastUnfiltered.current = unfiltered;
  const donutData = unfiltered ?? lastUnfiltered.current;

  const d = overview.data;
  const gameName = availableGames.find((g) => g.game_key === selectedGameId)?.game_name ?? null;

  // Monthly series, sliced on the client so switching range never refetches
  const rows = monthly.data ?? [];
  const visible = range === "all" ? rows : rows.slice(-Number(range));
  const bars = visible.map((r) => ({
    key: r.time_bucket,
    label: fmtMonth(r.time_bucket, true),
    short: fmtBucketShort(r.time_bucket, "month"),
    value: Number(r.total_matches),
  }));
  const last = rows[rows.length - 1];
  const prev = rows[rows.length - 2];
  const monthChange =
    last && prev && Number(prev.total_matches) > 0
      ? ((Number(last.total_matches) - Number(prev.total_matches)) / Number(prev.total_matches)) * 100
      : null;

  const segments = (donutData?.matches_by_game ?? []).map((g, i) => {
    const key = availableGames.find((x) => x.game_name === g.game_name)?.game_key ?? i + 1;
    return { key, label: g.game_name, value: Number(g.match_count), color: gameColor(key) };
  });

  const avgMatchMinutes = d && d.total_matches > 0 ? (d.total_duration_hours * 60) / d.total_matches : null;
  const gameCount = availableGames.length || d?.matches_by_game.length || 0;

  // While another game loads, the old total must not be captioned with the new game's name
  const status = d && !overview.busy ? (
    <>
      {fmtInt(d.total_matches)} matches {gameName ? `in ${gameName}` : `across ${fmtInt(gameCount)} games`},{" "}
      {d.open_alerts === 0
        ? "no alerts waiting for review"
        : `${fmtInt(d.open_alerts)} ${d.open_alerts === 1 ? "alert" : "alerts"} waiting for review`}
    </>
  ) : overview.error ? (
    "The summary figures could not be loaded"
  ) : (
    <span className="skeleton inline-block h-4 w-72 align-middle" aria-hidden="true" />
  );

  return (
    <div className="route-enter space-y-6">
      <PageHeader
        title="Overview"
        description={status}
        actions={
          user && (
            <>
              {hasRole(user, "analyst") && (
                <Link href="/exports" className={buttonClass("secondary")}>
                  Export data
                </Link>
              )}
              {!hasRole(user, "analyst") && (
                <Link href="/leaderboards" className={buttonClass("secondary")}>
                  Leaderboards
                </Link>
              )}
              {hasRole(user, "reviewer") && (
                <Link href="/integrity" className={buttonClass("primary")}>
                  Review alerts
                </Link>
              )}
            </>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title="Matches per month"
          description={gameName ?? "All games"}
          actions={<Segmented label="Range" options={RANGES} value={range} onChange={setRange} size="sm" />}
        >
          {monthly.error && !monthly.data ? (
            <ErrorState what="monthly matches" message={monthly.error} onRetry={monthly.retry} />
          ) : monthly.initialLoading ? (
            <Skeleton className="h-[272px] w-full" />
          ) : bars.length === 0 ? (
            <EmptyState title="No matches recorded yet">Monthly counts appear here once matches are imported.</EmptyState>
          ) : (
            <BarChart
              data={bars}
              unit="matches"
              label={`Matches per month, ${gameName ?? "all games"}`}
              busy={monthly.busy}
            />
          )}
        </Panel>

        <Panel title="Matches by game" description="Choose a game to filter this page">
          {!donutData && (overview.error || unfilteredFetch.error) ? (
            <ErrorState
              what="matches by game"
              message={overview.error || unfilteredFetch.error}
              onRetry={selectedGameId ? unfilteredFetch.retry : overview.retry}
            />
          ) : !donutData ? (
            <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col">
              <Skeleton className="h-[168px] w-[168px] rounded-full" />
              <div className="w-full flex-1 space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </div>
            </div>
          ) : (
            <DonutChart segments={segments} selectedKey={selectedGameId} onSelect={setSelectedGameId} />
          )}
        </Panel>
      </div>

      {overview.error && !d ? (
        <Panel>
          <ErrorState what="the summary figures" message={overview.error} onRetry={overview.retry} />
        </Panel>
      ) : (
        // The page entrance animation holds opacity on direct children, so the dimming sits one level down
        <div>
          <div
            className={`grid grid-cols-1 gap-4 transition-opacity duration-base ease-standard sm:grid-cols-2 lg:grid-cols-4 ${
              overview.busy ? "opacity-60" : ""
            }`}
          >
            <StatCard
              label="Matches"
              value={d?.total_matches}
              caption={gameName ? `In ${gameName}` : gameCount ? `Across ${fmtInt(gameCount)} games` : undefined}
              loading={overview.initialLoading}
            />
            <StatCard label="Players" value={d?.total_players} loading={overview.initialLoading} />
            <StatCard label="Teams" value={d?.total_teams} loading={overview.initialLoading} />
            <StatCard label="Tournaments" value={d?.total_tournaments} loading={overview.initialLoading} />
            <StatCard
              label="Open alerts"
              value={d?.open_alerts}
              caption="Waiting for review"
              tone={d && d.open_alerts > 0 ? "warn" : undefined}
              href="/integrity"
              loading={overview.initialLoading}
            />
            <StatCard
              label="Hours played"
              value={d?.total_duration_hours}
              caption={avgMatchMinutes !== null ? `Average match ${fmtDec(avgMatchMinutes, 1)} min` : undefined}
              loading={overview.initialLoading}
            />
            <StatCard
              label={last ? `Matches in ${fmtMonth(last.time_bucket, true)}` : "Latest month"}
              value={last ? Number(last.total_matches) : null}
              change={
                monthChange !== null && prev
                  ? { text: fmtSignedPct(monthChange), against: `vs ${fmtMonth(prev.time_bucket, true)}`, good: monthChange >= 0 }
                  : null
              }
              loading={monthly.initialLoading}
            />
            <StatCard
              label="Most wins"
              display={d ? d.top_winning_team?.team_name ?? "—" : null}
              caption={d?.top_winning_team ? `${fmtInt(d.top_winning_team.wins)} wins` : undefined}
              loading={overview.initialLoading}
            />
          </div>
        </div>
      )}
    </div>
  );
}
