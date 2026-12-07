"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import { apiFetch } from "@/lib/api";
import { ChevronRightIcon, AlertTriangleIcon, DownloadIcon } from "@/components/icons";

interface TeamSummary {
  team_key: number;
  team_name: string;
  country: string;
  region: string;
  founded_year: number;
}

export default function TeamComparisonPage() {
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [teamAId, setTeamAId] = useState<number>(0);
  const [teamBId, setTeamBId] = useState<number>(0);
  const [compareData, setCompareData] = useState<any>(null);
  const [teamAMaps, setTeamAMaps] = useState<any[]>([]);
  const [teamBMaps, setTeamBMaps] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Load list of all teams
  useEffect(() => {
    apiFetch<{ data: TeamSummary[] }>("/teams")
      .then((res) => {
        setTeams(res.data || []);
        if (res.data && res.data.length >= 2) {
          const requested = Number(new URLSearchParams(window.location.search).get("team_a"));
          const first = res.data.find((t) => t.team_key === requested) || res.data[0];
          const second = res.data.find((t) => t.team_key !== first.team_key) || res.data[1];
          setTeamAId(first.team_key);
          setTeamBId(second.team_key);
        }
      })
      .catch((err) => console.error("Error loading teams:", err));
  }, []);

  // Fetch comparison data when team A or B changes
  useEffect(() => {
    if (!teamAId || !teamBId) return;

    if (teamAId === teamBId) {
      setError("Please select two distinct teams for comparison.");
      setCompareData(null);
      return;
    }

    setError(null);
    setLoading(true);

    Promise.all([
      apiFetch<{ data: any }>(`/teams/compare?team_a=${teamAId}&team_b=${teamBId}`),
      apiFetch<{ data: any[] }>(`/teams/${teamAId}/map-winrates`),
      apiFetch<{ data: any[] }>(`/teams/${teamBId}/map-winrates`),
    ])
      .then(([compRes, aMapRes, bMapRes]) => {
        setCompareData(compRes.data);
        setTeamAMaps(aMapRes.data || []);
        setTeamBMaps(bMapRes.data || []);
      })
      .catch((err) => {
        setError(err.message || "Failed to load team comparison");
        setCompareData(null);
      })
      .finally(() => setLoading(false));
  }, [teamAId, teamBId]);

  const handleSwap = () => {
    const temp = teamAId;
    setTeamAId(teamBId);
    setTeamBId(temp);
  };

  const teamA = compareData?.team_a;
  const teamB = compareData?.team_b;
  const h2h = compareData?.head_to_head;

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center space-x-2 text-xs text-muted">
          <Link href="/teams" className="hover:text-foreground transition-colors">
            Teams
          </Link>
          <ChevronRightIcon className="h-3 w-3 text-muted/60" />
          <span className="font-semibold text-teal-accent">Tactical Comparison</span>
        </nav>

        {/* Header & Team Selectors */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between rounded-lg border border-hairline bg-surface p-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Tactical Team Comparison</h1>
            <p className="text-sm text-muted">Head-to-head franchise metrics, win rates, and map proficiency</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Team A Dropdown */}
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-teal-accent uppercase">Team A:</span>
              <select
                value={teamAId}
                onChange={(e) => setTeamAId(parseInt(e.target.value, 10))}
                className="rounded border border-hairline bg-surfaceElevated px-3 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
              >
                {teams.map((t) => (
                  <option key={t.team_key} value={t.team_key}>
                    {t.team_name} ({t.region})
                  </option>
                ))}
              </select>
            </div>

            {/* Swap Button */}
            <button
              onClick={handleSwap}
              className="rounded border border-hairline bg-surfaceElevated px-2.5 py-1 text-xs font-bold text-muted hover:text-foreground hover:bg-surface transition-colors"
              title="Swap Teams"
            >
              ⇄ Swap
            </button>

            {/* Team B Dropdown */}
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-comparison-purple uppercase">Team B:</span>
              <select
                value={teamBId}
                onChange={(e) => setTeamBId(parseInt(e.target.value, 10))}
                className="rounded border border-hairline bg-surfaceElevated px-3 py-1.5 text-xs text-foreground focus:border-comparison-purple focus:outline-none"
              >
                {teams.map((t) => (
                  <option key={t.team_key} value={t.team_key}>
                    {t.team_name} ({t.region})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Validation Error Banner */}
        {error && (
          <div className="rounded-lg border border-coral-alert/30 bg-coral-alert/10 p-4 text-xs text-coral-alert flex items-center space-x-2">
            <AlertTriangleIcon className="h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Comparison Data Display */}
        {compareData && (
          <>
            {/* Team Identity Bands */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Team A Card */}
              <div className="rounded-lg border border-teal-accent/40 bg-surface p-6 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-teal-accent" />
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="text-[10px] font-bold font-mono text-teal-accent uppercase tracking-wider block">
                      TEAM A
                    </span>
                    <h2 className="text-2xl font-bold text-foreground mt-0.5">{teamA.info.team_name}</h2>
                    <p className="text-xs text-muted">
                      {teamA.info.country} • {teamA.info.region} • Est. {teamA.info.founded_year}
                    </p>
                  </div>
                  <div className="rounded border border-teal-accent/30 bg-teal-accent/10 px-3 py-1.5 text-right font-mono">
                    <span className="text-[10px] text-muted block uppercase">Win Rate</span>
                    <span className="text-xl font-bold text-teal-accent">{teamA.stats.win_rate}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-hairline text-xs font-mono">
                  <div className="rounded bg-surfaceElevated p-2 text-center">
                    <span className="text-[10px] text-muted block font-sans">Matches</span>
                    <span className="font-bold text-foreground">{teamA.stats.total_matches}</span>
                  </div>
                  <div className="rounded bg-surfaceElevated p-2 text-center">
                    <span className="text-[10px] text-muted block font-sans">Record</span>
                    <span className="font-bold text-teal-accent">{teamA.stats.wins}W - {teamA.stats.losses}L</span>
                  </div>
                  <div className="rounded bg-surfaceElevated p-2 text-center">
                    <span className="text-[10px] text-muted block font-sans">Avg Duration</span>
                    <span className="font-bold text-foreground">{teamA.stats.avg_duration_min}m</span>
                  </div>
                </div>
              </div>

              {/* Team B Card */}
              <div className="rounded-lg border border-comparison-purple/40 bg-surface p-6 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-comparison-purple" />
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="text-[10px] font-bold font-mono text-comparison-purple uppercase tracking-wider block">
                      TEAM B
                    </span>
                    <h2 className="text-2xl font-bold text-foreground mt-0.5">{teamB.info.team_name}</h2>
                    <p className="text-xs text-muted">
                      {teamB.info.country} • {teamB.info.region} • Est. {teamB.info.founded_year}
                    </p>
                  </div>
                  <div className="rounded border border-comparison-purple/30 bg-comparison-purple/10 px-3 py-1.5 text-right font-mono">
                    <span className="text-[10px] text-muted block uppercase">Win Rate</span>
                    <span className="text-xl font-bold text-comparison-purple">{teamB.stats.win_rate}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-hairline text-xs font-mono">
                  <div className="rounded bg-surfaceElevated p-2 text-center">
                    <span className="text-[10px] text-muted block font-sans">Matches</span>
                    <span className="font-bold text-foreground">{teamB.stats.total_matches}</span>
                  </div>
                  <div className="rounded bg-surfaceElevated p-2 text-center">
                    <span className="text-[10px] text-muted block font-sans">Record</span>
                    <span className="font-bold text-comparison-purple">{teamB.stats.wins}W - {teamB.stats.losses}L</span>
                  </div>
                  <div className="rounded bg-surfaceElevated p-2 text-center">
                    <span className="text-[10px] text-muted block font-sans">Avg Duration</span>
                    <span className="font-bold text-foreground">{teamB.stats.avg_duration_min}m</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Head-to-Head (H2H) Result Card */}
            <div className="rounded-lg border border-hairline bg-surface p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Head-to-Head Encounters
                </h3>
                <span className="text-[11px] font-mono text-muted">
                  Total Encounters: {h2h?.total_h2h_matches || 0}
                </span>
              </div>

              {h2h?.total_h2h_matches > 0 ? (
                <div className="flex items-center space-x-6">
                  <div className="flex-1 text-right">
                    <span className="text-xs font-bold text-teal-accent">{teamA.info.team_name}</span>
                    <div className="text-3xl font-bold font-mono text-teal-accent">{h2h.team_a_wins} Wins</div>
                  </div>
                  <div className="text-muted font-bold text-sm uppercase px-3 py-1 rounded bg-surfaceElevated border border-hairline">
                    VS
                  </div>
                  <div className="flex-1 text-left">
                    <span className="text-xs font-bold text-comparison-purple">{teamB.info.team_name}</span>
                    <div className="text-3xl font-bold font-mono text-comparison-purple">{h2h.team_b_wins} Wins</div>
                  </div>
                </div>
              ) : (
                <div className="rounded border border-hairline bg-surfaceElevated p-4 text-center text-xs text-muted">
                  No recorded head-to-head matches between these two franchises in the current dataset.
                </div>
              )}
            </div>

            {/* Map Win-Rate Comparison */}
            <div className="rounded-lg border border-hairline bg-surface p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Map Win-Rate Matrix
                </h3>
                <div className="flex items-center space-x-4 text-[11px]">
                  <span className="flex items-center space-x-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-teal-accent" />
                    <span className="text-muted">{teamA.info.team_name}</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-comparison-purple" />
                    <span className="text-muted">{teamB.info.team_name}</span>
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                {teamAMaps.slice(0, 6).map((m) => {
                  const bMap = teamBMaps.find((bm) => bm.map_name === m.map_name) || { win_percentage: 0, matches_played: 0 };
                  return (
                    <div key={m.map_name} className="rounded border border-hairline bg-surfaceElevated p-3">
                      <div className="flex justify-between items-center text-xs mb-2">
                        <span className="font-semibold text-foreground">{m.map_name}</span>
                        <div className="flex space-x-4 font-mono text-[11px]">
                          <span className="text-teal-accent">{m.win_percentage}% (n={m.matches_played})</span>
                          <span className="text-muted">vs</span>
                          <span className="text-comparison-purple">{bMap.win_percentage}% (n={bMap.matches_played})</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 h-2 rounded bg-surface overflow-hidden">
                        <div className="flex justify-end">
                          <div
                            className="h-full bg-teal-accent rounded-l"
                            style={{ width: `${Math.min(100, m.win_percentage)}%` }}
                          />
                        </div>
                        <div className="flex justify-start">
                          <div
                            className="h-full bg-comparison-purple rounded-r"
                            style={{ width: `${Math.min(100, bMap.win_percentage)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
