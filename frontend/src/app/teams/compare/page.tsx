"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApi } from "@/lib/useApi";
import { useCountUp } from "@/lib/useCountUp";
import { fmtInt, fmtPct } from "@/lib/format";
import { FilterBar, PageHeader, Panel } from "@/components/ui/layout";
import { Select, buttonClass } from "@/components/ui/controls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { ChevronRightIcon, SwapIcon } from "@/components/icons";

interface TeamSummary {
  team_key: number;
  team_name: string;
  country: string | null;
  region: string | null;
  founded_year: number | null;
}

interface TeamStats {
  total_matches: number;
  wins: number;
  losses: number;
  win_rate: number;
  avg_duration_min: number;
}

interface CompareData {
  team_a: { info: TeamSummary; stats: TeamStats };
  team_b: { info: TeamSummary; stats: TeamStats };
  head_to_head: { total_h2h_matches: number; team_a_wins: number; team_b_wins: number } | null;
}

interface MapRate {
  map_name: string;
  matches_played: number;
  win_percentage: number;
}

// Team A is cobalt and Team B is lime everywhere on this page
const SIDE = {
  a: { fill: "bg-accent-bright", label: "Team A" },
  b: { fill: "bg-signal", label: "Team B" },
} as const;

export default function TeamComparisonPage() {
  const teams = useApi<TeamSummary[]>("/teams");
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);

  // Start from ?team_a= when a team's Compare link was used, otherwise the first two teams
  useEffect(() => {
    const list = teams.data;
    if (!list || list.length < 2 || a) return;
    const requested = Number(new URLSearchParams(window.location.search).get("team_a"));
    const first = list.find((t) => t.team_key === requested) ?? list[0];
    const second = list.find((t) => t.team_key !== first.team_key) ?? list[1];
    setA(first.team_key);
    setB(second.team_key);
  }, [teams.data, a]);

  const valid = a > 0 && b > 0 && a !== b;
  const compare = useApi<CompareData>(valid ? `/teams/compare?team_a=${a}&team_b=${b}` : null);
  const mapsA = useApi<MapRate[]>(valid ? `/teams/${a}/map-winrates` : null);
  const mapsB = useApi<MapRate[]>(valid ? `/teams/${b}/map-winrates` : null);

  const swap = () => {
    setA(b);
    setB(a);
  };

  const data = valid ? compare.data : undefined;
  // Map bars are labelled with the team names, so show them only once all three requests match the chosen pair
  const mapsReady = !(compare.loading || mapsA.loading || mapsB.loading || mapsA.error || mapsB.error);
  // Replays the bar animations whenever the pair changes
  const pairKey = `${a}-${b}`;

  return (
    <div className="route-enter space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-fg-3">
        <Link href="/teams" className="transition-colors duration-fast ease-standard hover:text-fg">
          Teams
        </Link>
        <ChevronRightIcon size={12} />
        <span className="text-fg-2" aria-current="page">
          Compare
        </span>
      </nav>

      <PageHeader title="Compare teams" description="Records, head-to-head results and map win rates" />

      <FilterBar>
        <Select label="Team A" showLabel value={a || ""} onChange={(e) => setA(Number(e.target.value))} className="w-60">
          {(teams.data ?? []).map((t) => (
            <option key={t.team_key} value={t.team_key}>
              {t.team_name}
            </option>
          ))}
        </Select>
        <button type="button" onClick={swap} disabled={!a || !b} aria-label="Swap teams" title="Swap teams" className={buttonClass("secondary", "md", "w-8 !px-0")}>
          <SwapIcon size={16} />
        </button>
        <Select label="Team B" showLabel value={b || ""} onChange={(e) => setB(Number(e.target.value))} className="w-60">
          {(teams.data ?? []).map((t) => (
            <option key={t.team_key} value={t.team_key}>
              {t.team_name}
            </option>
          ))}
        </Select>
      </FilterBar>

      {teams.error && !teams.data && <ErrorState what="teams" message={teams.error} onRetry={teams.retry} />}

      {a > 0 && a === b && (
        <p role="alert" className="text-[13px] text-warn">
          Choose two different teams to compare
        </p>
      )}

      {valid && compare.error && !compare.data ? (
        <ErrorState what="the comparison" message={compare.error} onRetry={compare.retry} />
      ) : valid ? (
        <>
          {/* The page entrance animation holds opacity on direct children, so the dimming sits one level down */}
          <div>
            <div className={`space-y-6 transition-opacity duration-base ease-standard ${compare.busy ? "opacity-50" : ""}`}>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <TeamPanel side="a" team={data?.team_a} />
                <TeamPanel side="b" team={data?.team_b} />
              </div>

              <HeadToHead data={data} pairKey={pairKey} />
            </div>
          </div>

          <MapRates
            pairKey={pairKey}
            nameA={data?.team_a.info.team_name}
            nameB={data?.team_b.info.team_name}
            mapsA={mapsReady ? mapsA.data : undefined}
            mapsB={mapsReady ? mapsB.data : undefined}
            error={mapsA.error || mapsB.error}
            onRetry={() => {
              mapsA.retry();
              mapsB.retry();
            }}
          />
        </>
      ) : teams.initialLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <TeamPanel side="a" />
          <TeamPanel side="b" />
        </div>
      ) : null}
    </div>
  );
}

function Key({ side }: { side: "a" | "b" }) {
  return <span className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${SIDE[side].fill}`} aria-hidden="true" />;
}

function TeamPanel({ side, team }: { side: "a" | "b"; team?: { info: TeamSummary; stats: TeamStats } }) {
  const winRate = useCountUp(team ? Number(team.stats.win_rate) : null);
  if (!team) {
    return (
      <section className="rounded-card border border-line bg-panel p-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-2 h-4 w-56" />
        <Skeleton className="mt-6 h-12 w-full" />
      </section>
    );
  }
  const { info, stats } = team;
  const where = [info.country, info.region].filter(Boolean).join(", ");
  return (
    <section aria-label={`${SIDE[side].label}: ${info.team_name}`} className="rounded-card border border-line bg-panel p-5">
      <div className="flex items-center gap-2">
        <Key side={side} />
        <h2 className="truncate text-[16px] font-medium text-fg">{info.team_name}</h2>
      </div>
      <p className="mt-1 text-[13px] text-fg-2">
        {where}
        {info.founded_year ? `${where ? ", " : ""}founded ${info.founded_year}` : ""}
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <div>
          <dt className="text-[12px] text-fg-3">Win rate</dt>
          <dd className="mt-1 font-num text-[28px] font-semibold leading-8 text-fg">{winRate === null ? "—" : fmtPct(winRate)}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-fg-3">Matches</dt>
          <dd className="mt-1 font-num text-[28px] font-semibold leading-8 text-fg">{fmtInt(stats.total_matches)}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-fg-3">Record</dt>
          <dd className="mt-1 text-[13px] leading-8 text-fg-2">
            <span className="font-num text-[16px] text-fg">{fmtInt(stats.wins)}</span> won,{" "}
            <span className="font-num text-[16px] text-fg">{fmtInt(stats.losses)}</span> lost
          </dd>
        </div>
        <div>
          <dt className="text-[12px] text-fg-3">Average length</dt>
          <dd className="mt-1 text-[13px] leading-8 text-fg-2">
            <span className="font-num text-[16px] text-fg">{Math.round(Number(stats.avg_duration_min))}</span> min
          </dd>
        </div>
      </dl>
    </section>
  );
}

function HeadToHead({ data, pairKey }: { data?: CompareData; pairKey: string }) {
  const h2h = data?.head_to_head;
  const total = Number(h2h?.total_h2h_matches ?? 0);
  const aWins = Number(h2h?.team_a_wins ?? 0);
  const bWins = Number(h2h?.team_b_wins ?? 0);
  const other = Math.max(0, total - aWins - bWins);

  return (
    <Panel
      title="Head-to-head"
      description={data ? (total ? `${fmtInt(total)} matches against each other` : undefined) : undefined}
    >
      {!data ? (
        <Skeleton className="h-16 w-full" />
      ) : !total ? (
        <EmptyState title="These teams haven't played each other">Pick another pair to see head-to-head results.</EmptyState>
      ) : (
        <div>
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="font-num text-[32px] font-semibold leading-9 text-fg">{fmtInt(aWins)}</p>
              <p className="mt-1 flex items-center gap-2 text-[13px] text-fg-2">
                <Key side="a" />
                {data.team_a.info.team_name} wins
              </p>
            </div>
            {other > 0 && <p className="pb-0.5 text-[12px] text-fg-3">{fmtInt(other)} without a winner</p>}
            <div className="text-right">
              <p className="font-num text-[32px] font-semibold leading-9 text-fg">{fmtInt(bWins)}</p>
              <p className="mt-1 flex items-center justify-end gap-2 text-[13px] text-fg-2">
                {data.team_b.info.team_name} wins
                <Key side="b" />
              </p>
            </div>
          </div>
          <div key={pairKey} className="mt-4 flex h-2 gap-[2px]" aria-hidden="true">
            {aWins > 0 && (
              <span className="meter-fill rounded-l-[4px] bg-accent-bright" style={{ flex: `${aWins} 1 0` }} />
            )}
            {other > 0 && <span className="meter-fill bg-fg-3/40" style={{ flex: `${other} 1 0`, transformOrigin: "center" }} />}
            {bWins > 0 && (
              <span className="meter-fill rounded-r-[4px] bg-signal" style={{ flex: `${bWins} 1 0`, transformOrigin: "right center" }} />
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}

function MapRates({
  pairKey,
  nameA,
  nameB,
  mapsA,
  mapsB,
  error,
  onRetry,
}: {
  pairKey: string;
  nameA?: string;
  nameB?: string;
  mapsA?: MapRate[];
  mapsB?: MapRate[];
  error: string | null;
  onRetry: () => void;
}) {
  // Every map either team has played, most played first
  const rows = useMemo(() => {
    if (!mapsA || !mapsB) return null;
    const byMap = new Map<string, { a?: MapRate; b?: MapRate }>();
    mapsA.forEach((m) => byMap.set(m.map_name, { ...byMap.get(m.map_name), a: m }));
    mapsB.forEach((m) => byMap.set(m.map_name, { ...byMap.get(m.map_name), b: m }));
    return Array.from(byMap, ([name, v]) => ({ name, ...v }))
      .sort((x, y) => (y.a?.matches_played ?? 0) + (y.b?.matches_played ?? 0) - ((x.a?.matches_played ?? 0) + (x.b?.matches_played ?? 0)))
      .slice(0, 8);
  }, [mapsA, mapsB]);

  const describe = (team: string | undefined, r?: MapRate) =>
    r ? `${team}: ${fmtPct(r.win_percentage, 0)} of ${fmtInt(r.matches_played)} matches won` : `${team}: no matches`;

  return (
    <Panel
      title="Map win rates"
      description="Share of matches won on each map"
      actions={
        nameA && nameB ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-fg-2">
            <span className="inline-flex items-center gap-2">
              <Key side="a" />
              {nameA}
            </span>
            <span className="inline-flex items-center gap-2">
              <Key side="b" />
              {nameB}
            </span>
          </div>
        ) : undefined
      }
    >
      {error && !rows ? (
        <ErrorState what="map win rates" message={error} onRetry={onRetry} />
      ) : !rows ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
      ) : !rows.length ? (
        <EmptyState title="No map results for these teams" />
      ) : (
        <ul key={pairKey} className="space-y-1">
          {rows.map((r) => (
            <li key={r.name} className="grid h-9 grid-cols-[1fr_minmax(72px,112px)_1fr] items-center gap-3" title={`${describe(nameA, r.a)}\n${describe(nameB, r.b)}`}>
              <span className="sr-only">
                {r.name}. {describe(nameA, r.a)}. {describe(nameB, r.b)}.
              </span>
              {/* Bars grow outward from the map name; each value sits at its bar's end */}
              <div className="flex justify-end pl-12" aria-hidden="true">
                {r.a ? (
                  <span className="relative h-3" style={{ width: `${Math.min(100, Number(r.a.win_percentage))}%` }}>
                    <span className="meter-fill rounded-l-[4px] bg-accent-bright" style={{ transformOrigin: "right center" }} />
                    <span className="absolute right-full top-1/2 mr-2 -translate-y-1/2 font-num text-[13px] tabular-nums text-fg">
                      {fmtPct(r.a.win_percentage, 0)}
                    </span>
                  </span>
                ) : (
                  <span className="text-[13px] text-fg-3">—</span>
                )}
              </div>
              <span className="truncate text-center text-[13px] text-fg-2" aria-hidden="true">
                {r.name}
              </span>
              <div className="flex pr-12" aria-hidden="true">
                {r.b ? (
                  <span className="relative h-3" style={{ width: `${Math.min(100, Number(r.b.win_percentage))}%` }}>
                    <span className="meter-fill rounded-r-[4px] bg-signal" />
                    <span className="absolute left-full top-1/2 ml-2 -translate-y-1/2 font-num text-[13px] tabular-nums text-fg">
                      {fmtPct(r.b.win_percentage, 0)}
                    </span>
                  </span>
                ) : (
                  <span className="text-[13px] text-fg-3">—</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
