"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import MatchDetailDrawer from "@/components/MatchDetailDrawer";
import { PaginatedResult } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useCountUp } from "@/lib/useCountUp";
import { fmtDate, fmtInr, fmtInt } from "@/lib/format";
import { Panel } from "@/components/ui/layout";
import { Segmented } from "@/components/ui/Segmented";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Pagination, table, TableSkeleton } from "@/components/ui/table";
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

interface Stage {
  stage: string;
  total_matches: number;
}

interface MatchRow {
  match_id: number;
  match_ts: string | null;
  stage: string;
  map_name: string;
  team_a_name: string;
  team_b_name: string;
  team_a_score: number;
  team_b_score: number;
  winning_team_name: string | null;
  duration_min: number | null;
}

const PAGE_SIZE = 25;

export default function TournamentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const tournamentId = parseInt(id, 10) || 1;

  const [stage, setStage] = useState("");
  const [page, setPage] = useState(1);
  const [openMatch, setOpenMatch] = useState<number | null>(null);

  const list = useApi<Tournament[]>("/tournaments");
  const stages = useApi<Stage[]>(`/tournaments/${tournamentId}/stages`);
  const matches = useApi<PaginatedResult<MatchRow>>(
    `/tournaments/${tournamentId}/matches?page=${page}&page_size=${PAGE_SIZE}${stage ? `&stage=${encodeURIComponent(stage)}` : ""}`,
  );

  useEffect(() => {
    setPage(1);
  }, [stage]);

  const t = list.data?.find((x) => x.tournament_key === tournamentId);
  const totalMatches = (stages.data ?? []).reduce((sum, s) => sum + Number(s.total_matches), 0);
  const prize = useCountUp(t?.prize_pool_inr != null ? Number(t.prize_pool_inr) : null, 700);
  const stageOptions = [{ value: "", label: "All stages" }, ...(stages.data ?? []).map((s) => ({ value: s.stage, label: s.stage }))];
  const shownStage = stages.data?.find((s) => s.stage === stage);

  return (
    <>
      <MatchDetailDrawer matchId={openMatch} onClose={() => setOpenMatch(null)} />

      <div className="route-enter space-y-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-fg-3">
          <Link href="/tournaments" className="transition-colors duration-fast ease-standard hover:text-fg">
            Tournaments
          </Link>
          <ChevronRightIcon size={12} />
          <span className="text-fg-2" aria-current="page">
            {t?.tournament_name ?? "Tournament"}
          </span>
        </nav>

        <section className="rounded-card border border-line bg-panel p-5">
          {list.error && !list.data ? (
            <ErrorState what="this tournament" message={list.error} onRetry={list.retry} />
          ) : !list.data ? (
            <div className="space-y-4">
              <Skeleton className="h-8 w-80" />
              <Skeleton className="h-4 w-96" />
            </div>
          ) : !t ? (
            <EmptyState title="This tournament doesn't exist" action={<Link href="/tournaments" className="text-[13px] text-accent-ink hover:underline">See all tournaments</Link>} />
          ) : (
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="min-w-0">
                <h1 className="text-title font-medium text-fg">{t.tournament_name}</h1>
                <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-[13px]">
                  {(
                    [
                      ["Tier", t.tier ? `Tier ${t.tier}` : "—"],
                      ["Region", t.region ?? "—"],
                      ["Dates", `${fmtDate(t.start_date)} to ${fmtDate(t.end_date)}`],
                      ["Matches", stages.data ? fmtInt(totalMatches) : "—"],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[12px] text-fg-3">{label}</dt>
                      <dd className="mt-0.5 text-fg">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="md:text-right">
                <p className="text-[12px] text-fg-3">Prize pool</p>
                <p className="mt-1 font-num text-figure font-semibold text-fg">{prize === null ? "—" : fmtInr(Math.round(prize))}</p>
              </div>
            </div>
          )}
        </section>

        <Panel
          title="Matches"
          description={
            matches.data
              ? `${fmtInt(matches.data.total)} matches${shownStage ? ` in ${shownStage.stage}` : ""}, newest first`
              : undefined
          }
          actions={
            stages.data && stages.data.length > 1 ? (
              <div className="max-w-full overflow-x-auto">
                <Segmented label="Stage" options={stageOptions} value={stage} onChange={setStage} size="sm" />
              </div>
            ) : undefined
          }
          bodyClassName="px-0 pb-0 pt-3"
        >
          {matches.error && !matches.data ? (
            <ErrorState what="matches" message={matches.error} onRetry={matches.retry} className="px-5" />
          ) : matches.initialLoading ? (
            <TableSkeleton rows={10} cols={6} />
          ) : !matches.data?.items.length ? (
            <EmptyState title="No matches in this stage" className="px-5" />
          ) : (
            <>
              <div className={`${table.wrap} transition-opacity duration-base ease-standard ${matches.busy ? "opacity-50" : ""}`}>
                <table className={table.table}>
                  <thead>
                    <tr className={table.headRow}>
                      <th className={table.th}>Date</th>
                      <th className={table.th}>Stage</th>
                      <th className={`${table.th} text-right`}>Team A</th>
                      <th className={`${table.th} text-center`}>Score</th>
                      <th className={table.th}>Team B</th>
                      <th className={table.th}>Map</th>
                      <th className={table.thNum}>Length</th>
                      <th className={table.th}>
                        <span className="sr-only">Details</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {matches.data.items.map((m) => {
                      const aWon = m.winning_team_name === m.team_a_name;
                      const bWon = m.winning_team_name === m.team_b_name;
                      return (
                        <tr key={m.match_id} onClick={() => setOpenMatch(m.match_id)} className={`${table.row} cursor-pointer`}>
                          <td className={table.td}>{fmtDate(m.match_ts)}</td>
                          <td className={table.td}>{m.stage}</td>
                          <td className={`${aWon ? `${table.tdMain} font-medium` : table.td} text-right`}>{m.team_a_name}</td>
                          <td className={`${table.td} text-center font-num tabular-nums`}>
                            <span className={aWon ? "text-fg" : "text-fg-3"}>{m.team_a_score}</span>
                            <span className="px-1 text-fg-3">–</span>
                            <span className={bWon ? "text-fg" : "text-fg-3"}>{m.team_b_score}</span>
                          </td>
                          <td className={bWon ? `${table.tdMain} font-medium` : table.td}>{m.team_b_name}</td>
                          <td className={table.td}>{m.map_name}</td>
                          <td className={`${table.num} text-fg-2`}>{m.duration_min ? `${m.duration_min} min` : "—"}</td>
                          <td className={`${table.td} w-10`}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMatch(m.match_id);
                              }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-control text-fg-3 transition-colors duration-fast ease-standard hover:bg-hover hover:text-fg"
                              aria-label={`Open match details, ${m.team_a_name} vs ${m.team_b_name}, ${fmtDate(m.match_ts)}`}
                            >
                              <ChevronRightIcon size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={matches.data.page}
                totalPages={matches.data.total_pages}
                total={matches.data.total}
                noun="matches"
                onChange={setPage}
              />
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
