"use client";

import React, { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { apiFetch, PaginatedResult } from "@/lib/api";

export default function TournamentsPage() {
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [selectedTournament, setSelectedTournament] = useState<number>(1);
  const [stages, setStages] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [stageFilter, setStageFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ data: any[] }>("/tournaments")
      .then((res) => {
        setTournaments(res.data);
        if (res.data.length > 0) {
          setSelectedTournament(res.data[0].tournament_key);
        }
      })
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    if (!selectedTournament) return;
    setLoading(true);
    Promise.all([
      apiFetch<{ data: any[] }>(`/tournaments/${selectedTournament}/stages`),
      apiFetch<{ data: PaginatedResult<any> }>(
        `/tournaments/${selectedTournament}/matches?page=1&page_size=20${stageFilter ? `&stage=${stageFilter}` : ""}`
      ),
    ])
      .then(([stagesRes, matchesRes]) => {
        setStages(stagesRes.data);
        setMatches(matchesRes.data.items);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [selectedTournament, stageFilter]);

  const activeTourney = tournaments.find((t) => t.tournament_key === selectedTournament);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Tournament Explorer</h1>
            <p className="text-sm text-muted">Tier classification, prize pool allocations, stages, and match schedule</p>
          </div>

          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Select Event:</label>
            <select
              value={selectedTournament}
              onChange={(e) => {
                setSelectedTournament(parseInt(e.target.value));
                setStageFilter("");
              }}
              className="rounded border border-hairline bg-surface px-3 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              {tournaments.map((t) => (
                <option key={t.tournament_key} value={t.tournament_key}>
                  [{t.tier}-Tier] {t.tournament_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tournament Meta Card */}
        {activeTourney && (
          <div className="rounded-lg border border-hairline bg-surface p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <span className="inline-block rounded bg-teal-accent/10 px-2 py-0.5 text-xs font-bold text-teal-accent border border-teal-accent/30 mb-2">
                  TIER {activeTourney.tier} CHAMPIONSHIP
                </span>
                <h2 className="text-xl font-bold text-foreground">{activeTourney.tournament_name}</h2>
                <p className="text-xs text-muted mt-1">
                  Region: {activeTourney.region} • Schedule: {activeTourney.start_date} to {activeTourney.end_date}
                </p>
              </div>
              <div className="rounded border border-hairline bg-background p-4 text-right">
                <span className="text-[11px] uppercase tracking-wider text-muted block">Prize Pool</span>
                <span className="font-mono text-2xl font-bold text-teal-accent tabular-nums">
                  ₹{activeTourney.prize_pool_inr ? Number(activeTourney.prize_pool_inr).toLocaleString() : "TBD"}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Stages Strip */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setStageFilter("")}
            className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
              stageFilter === "" ? "bg-teal-accent text-background" : "bg-surface border border-hairline text-muted hover:text-foreground"
            }`}
          >
            All Stages
          </button>
          {stages.map((st) => (
            <button
              key={st.stage}
              onClick={() => setStageFilter(st.stage)}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                stageFilter === st.stage
                  ? "bg-teal-accent text-background"
                  : "bg-surface border border-hairline text-muted hover:text-foreground"
              }`}
            >
              {st.stage} ({st.total_matches} matches)
            </button>
          ))}
        </div>

        {/* Matches Table */}
        <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-background/50 font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">Match ID</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Map</th>
                <th className="px-4 py-3">Team A</th>
                <th className="px-4 py-3 text-center">Score</th>
                <th className="px-4 py-3">Team B</th>
                <th className="px-4 py-3">Winner</th>
                <th className="px-4 py-3 text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted">Loading tournament matches...</td>
                </tr>
              ) : matches.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted">No matches found for this stage.</td>
                </tr>
              ) : (
                matches.map((m) => (
                  <tr key={m.match_id} className="hover:bg-surface-hover">
                    <td className="px-4 py-3 font-mono text-muted">#{m.match_id}</td>
                    <td className="px-4 py-3 text-muted">{new Date(m.match_ts).toLocaleDateString()}</td>
                    <td className="px-4 py-3 font-semibold text-foreground">{m.stage}</td>
                    <td className="px-4 py-3 text-muted">{m.map_name}</td>
                    <td className="px-4 py-3 font-medium text-foreground">{m.team_a_name}</td>
                    <td className="px-4 py-3 text-center font-mono font-bold text-foreground tabular-nums">
                      {m.team_a_score} - {m.team_b_score}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">{m.team_b_name}</td>
                    <td className="px-4 py-3 text-teal-accent font-semibold">{m.winning_team_name}</td>
                    <td className="px-4 py-3 text-right font-mono text-muted tabular-nums">{m.duration_min}m</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
