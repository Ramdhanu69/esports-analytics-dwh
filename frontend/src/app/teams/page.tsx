"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import { apiFetch } from "@/lib/api";
import { SearchIcon, ChevronRightIcon, ArrowRightIcon } from "@/components/icons";

interface TeamEntry {
  team_key: number;
  team_name: string;
  country: string;
  region: string;
  founded_year: number;
}

export default function TeamsDirectoryPage() {
  const [teams, setTeams] = useState<TeamEntry[]>([]);
  const [search, setSearch] = useState<string>("");
  const [regionFilter, setRegionFilter] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ data: TeamEntry[] }>("/teams")
      .then((res) => setTeams(res.data || []))
      .catch((err) => console.error("Error loading teams:", err))
      .finally(() => setLoading(false));
  }, []);

  const filteredTeams = teams.filter((t) => {
    const matchesSearch = t.team_name.toLowerCase().includes(search.toLowerCase()) ||
      t.country?.toLowerCase().includes(search.toLowerCase());
    const matchesRegion = !regionFilter || t.region === regionFilter;
    return matchesSearch && matchesRegion;
  });

  const uniqueRegions = Array.from(new Set(teams.map((t) => t.region).filter(Boolean)));

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Franchise &amp; Teams Directory</h1>
            <p className="text-sm text-muted">
              Professional esports organizations across conformed warehouse dimensions
            </p>
          </div>
          <Link
            href="/teams/compare"
            className="flex items-center space-x-2 rounded bg-teal-accent px-4 py-2 text-xs font-bold text-canvas hover:bg-teal-accent/90 transition-colors self-start sm:self-auto"
          >
            <span>Tactical Head-to-Head Compare</span>
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-surface p-4">
          <div className="relative flex-1 min-w-[200px]">
            <SearchIcon className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input
              type="text"
              placeholder="Search team or country..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded border border-hairline bg-background pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-teal-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Region:</label>
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="rounded border border-hairline bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="">All Regions</option>
              {uniqueRegions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Teams Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            <div className="col-span-full py-12 text-center text-xs text-muted">
              Loading teams...
            </div>
          ) : filteredTeams.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-muted">
              No teams match your search criteria.
            </div>
          ) : (
            filteredTeams.map((team) => (
              <div
                key={team.team_key}
                className="rounded-lg border border-hairline bg-surface p-5 hover:border-hairlineStrong transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-surfaceElevated border border-hairline px-2 py-0.5 text-[10px] font-mono text-muted uppercase">
                      {team.region || "Global"}
                    </span>
                    <span className="text-[11px] font-mono text-muted">Est. {team.founded_year || "2020"}</span>
                  </div>
                  <h3 className="text-lg font-bold text-foreground mt-2">{team.team_name}</h3>
                  <p className="text-xs text-muted mt-0.5">Country: {team.country || "International"}</p>
                </div>

                <div className="mt-5 pt-3 border-t border-hairline flex items-center justify-between">
                  <span className="text-[11px] font-mono text-teal-accent">#T-{String(team.team_key).padStart(3, "0")}</span>
                  <Link
                    href={`/teams/compare?team_a=${team.team_key}`}
                    className="rounded border border-hairline bg-surfaceElevated px-3 py-1 text-xs font-semibold text-foreground hover:border-teal-accent hover:text-teal-accent transition-colors"
                  >
                    Compare →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}
