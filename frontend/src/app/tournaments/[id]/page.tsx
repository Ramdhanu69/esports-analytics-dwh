"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import MatchDetailDrawer from "@/components/MatchDetailDrawer";
import { apiFetch, PaginatedResult } from "@/lib/api";
import { ChevronRightIcon } from "@/components/icons";

interface TournamentPageProps {
  params: Promise<{ id: string }>;
}

export default function TournamentDetailPage({ params }: TournamentPageProps) {
  const resolvedParams = use(params);
  const tournamentId = parseInt(resolvedParams.id, 10) || 1;

  const [tourney, setTourney] = useState<any>(null);
  const [stages, setStages] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [stageFilter, setStageFilter] = useState<string>("");
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiFetch<{ data: any[] }>("/tournaments"),
      apiFetch<{ data: any[] }>(`/tournaments/${tournamentId}/stages`),
      apiFetch<{ data: PaginatedResult<any> }>(
        `/tournaments/${tournamentId}/matches?page=1&page_size=25${stageFilter ? `&stage=${stageFilter}` : ""}`
      ),
    ])
      .then(([tourneysRes, stagesRes, matchesRes]) => {
        const found = tourneysRes.data.find((t) => t.tournament_key === tournamentId);
        setTourney(found || null);
        setStages(stagesRes.data || []);
        setMatches(matchesRes.data.items || []);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [tournamentId, stageFilter]);

  return (
    <AppLayout>
      <MatchDetailDrawer matchId={selectedMatchId} onClose={() => setSelectedMatchId(null)} />

      <div className="space-y-6">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center space-x-2 text-xs text-muted">
          <Link href="/tournaments" className="hover:text-foreground transition-colors">
            Tournaments
          </Link>
          <ChevronRightIcon className="h-3 w-3 text-muted/60" />
          <span className="font-semibold text-teal-accent">
            {tourney ? tourney.tournament_name : `Event #${tournamentId}`}
          </span>
        </nav>

        {/* Tournament Hero Card */}
        {tourney && (
          <div className="rounded-lg border border-hairline bg-surface p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <span className="inline-block rounded bg-teal-accent/10 px-2.5 py-0.5 text-xs font-bold text-teal-accent border border-teal-accent/30 mb-2">
                  TIER {tourney.tier} CHAMPIONSHIP
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">{tourney.tournament_name}</h1>
                <p className="text-xs text-muted mt-1">
                  Region: <strong className="text-foreground">{tourney.region}</strong> • Schedule:{" "}
                  {tourney.start_date} to {tourney.end_date}
                </p>
              </div>

              <div className="rounded border border-hairline bg-surfaceElevated p-4 text-right">
                <span className="text-[11px] uppercase tracking-wider text-muted block">Prize Allocation</span>
                <span className="font-mono text-2xl font-bold text-teal-accent tabular-nums">
                  ₹{tourney.prize_pool_inr ? Number(tourney.prize_pool_inr).toLocaleString() : "TBD"}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Stages Strip */}
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            onClick={() => setStageFilter("")}
            className={`rounded px-3 py-1.5 font-semibold transition-colors ${
              stageFilter === ""
                ? "bg-teal-accent text-canvas font-bold"
                : "border border-hairline bg-surface text-muted hover:text-foreground"
            }`}
          >
            All Stages ({stages.reduce((sum, stg) => sum + stg.total_matches, 0)} matches)
          </button>
          {stages.map((stg) => (
            <button
              key={stg.stage}
              onClick={() => setStageFilter(stg.stage)}
              className={`rounded px-3 py-1.5 font-semibold transition-colors ${
                stageFilter === stg.stage
                  ? "bg-teal-accent text-canvas font-bold"
                  : "border border-hairline bg-surface text-muted hover:text-foreground"
              }`}
            >
              {stg.stage} ({stg.total_matches} matches)
            </button>
          ))}
        </div>

        {/* Matches List */}
        <div className="rounded-lg border border-hairline bg-surface p-5 space-y-4">
          <h2 className="text-sm font-bold tracking-tight text-foreground uppercase">
            Tournament Match Schedule
          </h2>

          <div className="overflow-x-auto rounded border border-hairline">
            <table className="w-full text-left text-xs">
              <thead className="bg-surfaceElevated border-b border-hairline text-muted font-medium">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Stage</th>
                  <th className="py-2.5 px-3">Team 1</th>
                  <th className="py-2.5 px-3 text-center">Score</th>
                  <th className="py-2.5 px-3">Team 2</th>
                  <th className="py-2.5 px-3">Map</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 px-3 text-center">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-xs text-muted">
                      Loading tournament matches...
                    </td>
                  </tr>
                ) : matches.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-xs text-muted">
                      No matches recorded for the selected stage.
                    </td>
                  </tr>
                ) : (
                  matches.map((m) => (
                    <tr
                      key={m.match_id}
                      onClick={() => setSelectedMatchId(m.match_id)}
                      className="cursor-pointer hover:bg-surfaceElevated/60 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono text-muted">
                        {m.match_ts ? new Date(m.match_ts).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="rounded bg-surfaceElevated border border-hairline px-2 py-0.5 text-[10px] text-muted">
                          {m.stage}
                        </span>
                      </td>
                      <td className={`py-2.5 px-3 font-medium ${m.winning_team_name === m.team_a_name ? "text-teal-accent font-bold" : "text-foreground"}`}>
                        {m.team_a_name}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-foreground">
                        {m.team_a_score} - {m.team_b_score}
                      </td>
                      <td className={`py-2.5 px-3 font-medium ${m.winning_team_name === m.team_b_name ? "text-teal-accent font-bold" : "text-foreground"}`}>
                        {m.team_b_name}
                      </td>
                      <td className="py-2.5 px-3 text-teal-accent">{m.map_name}</td>
                      <td className="py-2.5 px-3 font-mono text-muted">{m.duration_min}m</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="rounded border border-hairline px-2 py-0.5 text-[10px] text-muted hover:text-foreground">
                          Inspect →
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
