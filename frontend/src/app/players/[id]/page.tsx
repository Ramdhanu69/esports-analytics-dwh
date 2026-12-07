"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import RatingHistoryChart from "@/components/RatingHistoryChart";
import MatchDetailDrawer from "@/components/MatchDetailDrawer";
import { apiFetch, PaginatedResult } from "@/lib/api";
import {
  InfoIcon,
  SearchIcon,
  FilterIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  DownloadIcon,
  ArrowRightIcon,
} from "@/components/icons";

interface PlayerProfilePageProps {
  params: Promise<{ id: string }>;
}

export default function PlayerProfilePage({ params }: PlayerProfilePageProps) {
  const resolvedParams = use(params);
  const playerId = parseInt(resolvedParams.id, 10) || 1;

  // State
  const [profile, setProfile] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [teams, setTeams] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [matchesTotal, setMatchesTotal] = useState<number>(0);
  const [matchesPage, setMatchesPage] = useState<number>(1);
  const [trend, setTrend] = useState<any[]>([]);
  const [maps, setMaps] = useState<any[]>([]);
  const [rankHistory, setRankHistory] = useState<any[]>([]);

  // Filters & Sub-states
  const [range, setRange] = useState<string>("1Y");
  const [selectedMapFilter, setSelectedMapFilter] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<string>("Overview");
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);

  // As-of Rank Query
  const [asOfDate, setAsOfDate] = useState<string>("2025-06-01");
  const [asOfRankResult, setAsOfRankResult] = useState<any>(null);
  const [asOfLoading, setAsOfLoading] = useState<boolean>(false);
  const [asOfError, setAsOfError] = useState<string | null>(null);

  // Watchlist & Share
  const [isWatchlisted, setIsWatchlisted] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [matchesLoading, setMatchesLoading] = useState<boolean>(false);
  const [trendLoading, setTrendLoading] = useState<boolean>(false);

  // Show toast notification
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Watchlist toggle with local persistence
  useEffect(() => {
    try {
      const saved = localStorage.getItem("matchintel_watchlist");
      if (saved) {
        const ids: number[] = JSON.parse(saved);
        setIsWatchlisted(ids.includes(playerId));
      }
    } catch {}
  }, [playerId]);

  const toggleWatchlist = () => {
    try {
      const saved = localStorage.getItem("matchintel_watchlist");
      let ids: number[] = saved ? JSON.parse(saved) : [];
      if (ids.includes(playerId)) {
        ids = ids.filter((id) => id !== playerId);
        setIsWatchlisted(false);
        showToast(`Player #${playerId} removed from watchlist`);
      } else {
        ids.push(playerId);
        setIsWatchlisted(true);
        showToast(`Player #${playerId} added to watchlist`);
      }
      localStorage.setItem("matchintel_watchlist", JSON.stringify(ids));
    } catch {}
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      showToast("Profile URL copied to clipboard");
    }
  };

  // Load Primary Profile, Maps, and Rank History
  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiFetch<{ data: any }>(`/players/${playerId}`),
      apiFetch<{ data: any[] }>(`/players/${playerId}/maps`),
      apiFetch<{ data: any[] }>(`/players/${playerId}/rank-history`),
    ])
      .then(([profRes, mapsRes, rankRes]) => {
        setProfile(profRes.data.profile);
        setStats(profRes.data.stats);
        setTeams(profRes.data.teams || []);
        setMaps(mapsRes.data || []);
        setRankHistory(rankRes.data || []);
      })
      .catch((err) => console.error("Error loading profile:", err))
      .finally(() => setLoading(false));
  }, [playerId]);

  // Load the full rating trend once; the range buttons filter it below
  useEffect(() => {
    setTrendLoading(true);
    apiFetch<{ data: any[] }>(`/players/${playerId}/rating-trend?window=5`)
      .then((res) => setTrend(res.data || []))
      .catch((err) => console.error("Error loading trend:", err))
      .finally(() => setTrendLoading(false));
  }, [playerId]);

  // Ranges count back from the player's latest match, so they work on historical data
  const rangeDays = range === "7D" ? 7 : range === "30D" ? 30 : range === "90D" ? 90 : 365;
  const latestMatch = trend.length > 0 ? new Date(trend[trend.length - 1].match_ts).getTime() : 0;
  const visibleTrend = trend.filter((t) => latestMatch - new Date(t.match_ts).getTime() <= rangeDays * 86400000);

  // Load Matches with pagination and optional map filter
  useEffect(() => {
    setMatchesLoading(true);
    let url = `/players/${playerId}/matches?page=${matchesPage}&page_size=10`;
    if (selectedMapFilter) url += `&map_id=${selectedMapFilter}`;

    apiFetch<{ data: PaginatedResult<any> }>(url)
      .then((res) => {
        setMatches(res.data.items || []);
        setMatchesTotal(res.data.total || 0);
      })
      .catch((err) => console.error("Error loading matches:", err))
      .finally(() => setMatchesLoading(false));
  }, [playerId, matchesPage, selectedMapFilter]);

  // Execute As-Of Rank Lookup
  const handleQueryAsOf = () => {
    if (!asOfDate) return;
    setAsOfLoading(true);
    setAsOfError(null);
    apiFetch<{ data: any }>(`/players/${playerId}/rank-as-of?at=${asOfDate}`)
      .then((res) => setAsOfRankResult(res.data))
      .catch((err) => {
        setAsOfRankResult(null);
        setAsOfError(err.message || "No rank recorded at that date");
      })
      .finally(() => setAsOfLoading(false));
  };

  // Compute Last 5 Match Results for Recent Form
  const recentFiveMatches = matches.slice(0, 5);

  return (
    <AppLayout>
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center space-x-2 rounded border border-teal-accent/40 bg-surfaceElevated px-4 py-2.5 text-xs font-semibold text-teal-accent shadow-2xl animate-fade-in">
          <CheckCircleIcon className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Match Detail Slide-out Drawer */}
      <MatchDetailDrawer matchId={selectedMatchId} onClose={() => setSelectedMatchId(null)} />

      <div className="space-y-6">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center space-x-2 text-xs text-muted">
          <Link href="/players" className="hover:text-foreground transition-colors">
            Players
          </Link>
          <ChevronRightIcon className="h-3 w-3 text-muted/60" />
          <span className="font-semibold text-teal-accent">
            {profile ? profile.handle : `Player #${playerId}`}
          </span>
        </nav>

        {/* 1. Identity Hero Banner */}
        <div className="rounded-lg border border-hairline bg-surface p-6 shadow-sm">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            {/* Player Identity Left */}
            <div className="flex items-center space-x-4">
              {/* Avatar Box with Initials */}
              <div className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-teal-accent/40 bg-teal-accent/10 text-2xl font-bold font-mono text-teal-accent shadow-inner">
                {profile ? profile.handle.slice(0, 2).toUpperCase() : "PL"}
              </div>

              <div>
                <div className="flex items-center space-x-3">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    {profile ? profile.handle : "Loading Player..."}
                  </h1>
                  <span className="rounded border border-hairline bg-surfaceElevated px-2 py-0.5 font-mono text-[11px] text-muted">
                    #P-{String(playerId).padStart(4, "0")}
                  </span>
                  {profile?.primary_role && (
                    <span className="rounded bg-teal-accent/10 px-2.5 py-0.5 text-[11px] font-semibold text-teal-accent border border-teal-accent/30">
                      {profile.primary_role}
                    </span>
                  )}
                  {profile?.is_flagged && (
                    <span className="rounded bg-coral-alert/10 px-2 py-0.5 text-[10px] font-bold text-coral-alert border border-coral-alert/30">
                      INTEGRITY FLAG
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  {profile?.real_name && <span>{profile.real_name}</span>}
                  {profile?.country && (
                    <span>
                      Country: <strong className="text-foreground">{profile.country}</strong>
                    </span>
                  )}
                  {teams.length > 0 && (
                    <span>
                      Team: <strong className="text-teal-accent">{teams[0].team_name}</strong>
                    </span>
                  )}
                  {profile?.game_name && (
                    <span>
                      Game: <strong className="text-foreground">{profile.game_name}</strong>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Actions Right */}
            <div className="flex items-center space-x-3 self-start md:self-auto">
              <button
                onClick={toggleWatchlist}
                className={`flex items-center space-x-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isWatchlisted
                    ? "border-amber-warning bg-amber-warning/10 text-amber-warning"
                    : "border-hairline bg-surfaceElevated text-foreground hover:border-hairlineStrong hover:bg-surface"
                }`}
              >
                <span>{isWatchlisted ? "★" : "☆"}</span>
                <span>{isWatchlisted ? "Watchlisted" : "Watchlist"}</span>
              </button>

              <button
                onClick={handleShare}
                className="flex items-center space-x-1.5 rounded border border-hairline bg-surfaceElevated px-3 py-1.5 text-xs font-semibold text-foreground hover:border-hairlineStrong hover:bg-surface transition-colors"
              >
                <span>↗</span>
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Contextual Tabs */}
          <div className="mt-6 border-t border-hairline pt-3 flex flex-wrap gap-2 text-xs font-medium">
            {["Overview", "Match history", "Map performance", "Rank history", "Trends"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 rounded transition-colors ${
                  activeTab === tab
                    ? "bg-teal-accent/20 text-teal-accent font-bold border border-teal-accent/40"
                    : "text-muted hover:text-foreground hover:bg-surfaceElevated border border-transparent"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Six Contextual KPI Blocks */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {/* Rating */}
          <div className="rounded-lg border border-hairline bg-surface p-4 flex flex-col justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Rating</span>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-teal-accent">
                {stats ? stats.avg_rating : "—"}
              </p>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
              <span>Avg match rating</span>
              <span className="font-mono text-teal-accent">★</span>
            </div>
          </div>

          {/* Win Rate */}
          <div className="rounded-lg border border-hairline bg-surface p-4 flex flex-col justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Win Rate</span>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                {stats?.win_rate !== undefined ? `${stats.win_rate}%` : "—"}
              </p>
            </div>
            <div className="mt-2 text-[11px] text-muted font-mono">
              W: {stats?.win_count || 0} / L: {stats?.loss_count || 0}
            </div>
          </div>

          {/* K/D Ratio */}
          <div className="rounded-lg border border-hairline bg-surface p-4 flex flex-col justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">K/D Ratio</span>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                {stats ? stats.kd_ratio : "—"}
              </p>
            </div>
            <div className="mt-2 text-[11px] text-muted font-mono">
              {stats ? `${stats.total_kills} K / ${stats.total_deaths} D` : "—"}
            </div>
          </div>

          {/* ADR */}
          <div className="rounded-lg border border-hairline bg-surface p-4 flex flex-col justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">ADR</span>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                {stats?.avg_damage_per_round !== undefined ? stats.avg_damage_per_round : "—"}
              </p>
            </div>
            <div className="mt-2 text-[11px] text-muted">
              Damage / round
            </div>
          </div>

          {/* Score / Rnd */}
          <div className="rounded-lg border border-hairline bg-surface p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Score / Rnd</span>
                <span title="Average combat score per round equivalent to ACS" className="cursor-help text-muted text-[10px]">ℹ</span>
              </div>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                {stats?.avg_score_per_round !== undefined ? stats.avg_score_per_round : "—"}
              </p>
            </div>
            <div className="mt-2 text-[11px] text-muted">
              Score metric (ACS eq.)
            </div>
          </div>

          {/* Matches */}
          <div className="rounded-lg border border-hairline bg-surface p-4 flex flex-col justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Matches</span>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                {stats?.total_matches || 0}
              </p>
            </div>
            <div className="mt-2 text-[11px] text-teal-accent font-mono">
              Sample n={stats?.total_matches || 0}
            </div>
          </div>
        </div>

        {/* 3. Dominant Rating History & Performance Overview */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Rating History Chart (2 Columns) */}
          <div className="lg:col-span-2">
            <RatingHistoryChart
              data={visibleTrend}
              range={range}
              onRangeChange={setRange}
              loading={trendLoading}
            />
          </div>

          {/* Performance & Playstyle (1 Column) */}
          <div className="rounded-lg border border-hairline bg-surface p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-foreground uppercase mb-4">
                Performance &amp; Playstyle
              </h2>

              {/* Normalized Metric Bars */}
              <div className="space-y-3.5">
                {/* Aim / Headshot Rate */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted">Aim / Headshot Rate</span>
                    <span className="font-mono font-bold text-foreground">{stats?.avg_headshot_rate || 0}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-surfaceElevated overflow-hidden">
                    <div
                      className="h-full bg-teal-accent rounded"
                      style={{ width: `${Math.min(100, (stats?.avg_headshot_rate || 0) * 2.5)}%` }}
                    />
                  </div>
                </div>

                {/* K/D Ratio */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted">Kill / Death Efficiency</span>
                    <span className="font-mono font-bold text-foreground">{stats?.kd_ratio || 0}</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-surfaceElevated overflow-hidden">
                    <div
                      className="h-full bg-teal-accent rounded"
                      style={{ width: `${Math.min(100, ((stats?.kd_ratio || 0) / 2.0) * 100)}%` }}
                    />
                  </div>
                </div>

                {/* Damage Output */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted">Damage Output (ADR)</span>
                    <span className="font-mono font-bold text-foreground">{stats?.avg_damage_per_round || 0}</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-surfaceElevated overflow-hidden">
                    <div
                      className="h-full bg-teal-accent rounded"
                      style={{ width: `${Math.min(100, ((stats?.avg_damage_per_round || 0) / 200.0) * 100)}%` }}
                    />
                  </div>
                </div>

                {/* Impact Rating */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted">Composite Impact Rating</span>
                    <span className="font-mono font-bold text-teal-accent">{stats?.avg_rating || 0}</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-surfaceElevated overflow-hidden">
                    <div
                      className="h-full bg-teal-accent rounded"
                      style={{ width: `${Math.min(100, ((stats?.avg_rating || 0) / 2.0) * 100)}%` }}
                    />
                  </div>
                </div>

                {/* MVP Rate */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted">Match MVP Awards</span>
                    <span className="font-mono font-bold text-amber-warning">{stats?.mvp_count || 0} MVPs</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-surfaceElevated overflow-hidden">
                    <div
                      className="h-full bg-amber-warning rounded"
                      style={{ width: `${Math.min(100, ((stats?.mvp_count || 0) / Math.max(1, stats?.total_matches || 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Role Context Box */}
              <div className="mt-5 rounded border border-hairline bg-surfaceElevated p-3">
                <span className="text-[10px] font-mono font-bold uppercase text-teal-accent block">Primary Role</span>
                <p className="text-xs font-semibold text-foreground mt-0.5">{profile?.primary_role || "Unspecified Role"}</p>
                <p className="text-[11px] text-muted mt-1">
                  Tactical telemetry aggregated from conformed ADBMS warehouse facts. Advanced radar metrics unavailable for raw source.
                </p>
              </div>
            </div>

            <div className="mt-4 pt-2 border-t border-hairline flex items-center justify-between text-[11px] text-muted">
              <span>Career averages</span>
              <span className="font-mono text-teal-accent">Conformed</span>
            </div>
          </div>
        </div>

        {/* 4. Lower 3-Column Row: Maps, Temporal Rank, Recent Form */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Column 1: Map Performance */}
          <div className="rounded-lg border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">Map Performance</h2>
              {selectedMapFilter && (
                <button
                  onClick={() => setSelectedMapFilter(null)}
                  className="text-[11px] text-coral-alert hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>
            <div className="overflow-x-auto rounded border border-hairline">
              <table className="w-full text-left text-xs">
                <thead className="bg-surfaceElevated border-b border-hairline text-muted">
                  <tr>
                    <th className="py-2 px-2.5">Map</th>
                    <th className="py-2 px-2 text-right">Matches</th>
                    <th className="py-2 px-2 text-right">Win %</th>
                    <th className="py-2 px-2.5 text-right">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {maps.slice(0, 6).map((m) => {
                    const isSelected = selectedMapFilter === m.map_key;
                    return (
                      <tr
                        key={m.map_key}
                        onClick={() => setSelectedMapFilter(isSelected ? null : m.map_key)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-teal-accent/20 font-semibold" : "hover:bg-surfaceElevated"
                        }`}
                      >
                        <td className="py-2 px-2.5 text-foreground flex items-center space-x-1.5">
                          <span>{m.map_name}</span>
                          {isSelected && <span className="text-teal-accent">✓</span>}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-muted">{m.total_matches}</td>
                        <td className="py-2 px-2 text-right font-mono text-foreground">{m.win_rate}%</td>
                        <td className="py-2 px-2.5 text-right font-mono text-teal-accent font-bold">{m.avg_rating}</td>
                      </tr>
                    );
                  })}
                  {maps.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-xs text-muted">
                        No map records available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[10px] text-muted text-right">Click map row to filter match history</p>
          </div>

          {/* Column 2: Temporal Rank History (As-Of Lookup) */}
          <div className="rounded-lg border border-hairline bg-surface p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">Rank History &amp; As-Of</h2>
                <span className="text-[10px] font-mono text-teal-accent">SCD-2 Valid-To</span>
              </div>

              {/* As-Of Date Form */}
              <div className="rounded border border-hairline bg-surfaceElevated p-3 space-y-2">
                <span className="text-[11px] text-muted block font-medium">Query Point-in-Time Rank Snapshot:</span>
                <div className="flex items-center space-x-2">
                  <input
                    type="date"
                    value={asOfDate}
                    onChange={(e) => setAsOfDate(e.target.value)}
                    className="flex-1 rounded border border-hairline bg-surface px-2.5 py-1 text-xs font-mono text-foreground focus:border-teal-accent focus:outline-none"
                  />
                  <button
                    onClick={handleQueryAsOf}
                    disabled={asOfLoading}
                    className="rounded bg-teal-accent px-3 py-1 text-xs font-bold text-canvas hover:bg-teal-accent/90 transition-colors disabled:opacity-50"
                  >
                    {asOfLoading ? "..." : "Query As-Of"}
                  </button>
                </div>

                {asOfError && (
                  <p className="text-[11px] text-coral-alert">{asOfError}</p>
                )}

                {asOfRankResult && (
                  <div className="mt-2 pt-2 border-t border-hairline text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted">Rank Tier at {asOfDate}:</span>
                      <strong className="text-teal-accent font-semibold">{asOfRankResult.rank_tier}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Rating Points:</span>
                      <strong className="font-mono text-foreground">{Number(asOfRankResult.rank_points || 0).toLocaleString()}</strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Step Timeline Overview */}
              <div className="mt-3">
                <span className="text-[10px] uppercase font-bold text-muted block mb-1.5">Recorded Milestones</span>
                <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                  {rankHistory.slice(0, 3).map((rh, idx) => (
                    <div key={idx} className="flex justify-between items-center text-[11px] py-1 border-b border-hairline/50 font-mono">
                      <span className="text-foreground">{rh.rank_tier}</span>
                      <span className="text-teal-accent">{Number(rh.rank_points).toLocaleString()} pts</span>
                      <span className="text-muted text-[10px]">{rh.valid_from ? rh.valid_from.slice(0, 10) : "Initial"}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-2 text-[10px] text-muted">
              Grain: <code className="text-foreground">player_rank_history</code> intervals
            </div>
          </div>

          {/* Column 3: Recent Form */}
          <div className="rounded-lg border border-hairline bg-surface p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">Recent Form (Last 5)</h2>
                <span className="text-[10px] font-mono text-muted">Chronological</span>
              </div>

              {/* Last 5 Match Chips */}
              <div className="grid grid-cols-5 gap-2 my-4">
                {recentFiveMatches.map((m, idx) => {
                  const won = m.won;
                  return (
                    <div
                      key={m.match_id || idx}
                      onClick={() => setSelectedMatchId(m.match_id)}
                      className={`cursor-pointer rounded-lg border p-2 text-center transition-all hover:scale-105 ${
                        won
                          ? "border-emerald-success/40 bg-emerald-success/10 text-emerald-success"
                          : "border-coral-alert/40 bg-coral-alert/10 text-coral-alert"
                      }`}
                    >
                      <span className="font-bold text-base block font-mono">{won ? "W" : "L"}</span>
                      <span className="text-[10px] font-mono block text-foreground mt-0.5">
                        {m.match_rating}
                      </span>
                      <span className="text-[9px] text-muted block truncate mt-0.5">
                        {m.map_name}
                      </span>
                    </div>
                  );
                })}
                {recentFiveMatches.length === 0 && (
                  <div className="col-span-5 text-center text-xs text-muted py-4">
                    No recent matches recorded.
                  </div>
                )}
              </div>

              <div className="rounded border border-hairline bg-surfaceElevated p-3 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted">Recent Win Ratio:</span>
                  <span className="font-mono font-bold text-teal-accent">
                    {recentFiveMatches.length > 0
                      ? `${Math.round((recentFiveMatches.filter((m) => m.won).length / recentFiveMatches.length) * 100)}%`
                      : "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-muted">Avg Form Rating:</span>
                  <span className="font-mono font-bold text-foreground">
                    {recentFiveMatches.length > 0
                      ? (recentFiveMatches.reduce((acc, m) => acc + Number(m.match_rating), 0) / recentFiveMatches.length).toFixed(2)
                      : "—"}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2 text-[10px] text-muted">
              Click result chip to inspect match telemetry
            </div>
          </div>
        </div>

        {/* 5. Full-width Match History Table */}
        <div className="rounded-lg border border-hairline bg-surface p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center space-x-2">
              <h2 className="text-sm font-bold tracking-tight text-foreground uppercase">Match History</h2>
              <span className="text-xs font-mono text-muted">({matchesTotal} total matches)</span>
              {selectedMapFilter && (
                <span className="rounded bg-teal-accent/20 border border-teal-accent/40 px-2 py-0.5 text-[10px] font-semibold text-teal-accent">
                  Filtered to Map #{selectedMapFilter}
                </span>
              )}
            </div>

            {selectedMapFilter && (
              <button
                onClick={() => setSelectedMapFilter(null)}
                className="text-xs text-coral-alert hover:underline self-start sm:self-auto"
              >
                Clear map filter
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded border border-hairline">
            <table className="w-full text-left text-xs">
              <thead className="bg-surfaceElevated border-b border-hairline text-muted font-medium">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Tournament</th>
                  <th className="py-2.5 px-3">Opponent</th>
                  <th className="py-2.5 px-3">Map</th>
                  <th className="py-2.5 px-3">Score / Result</th>
                  <th className="py-2.5 px-3 text-right">K/D/A</th>
                  <th className="py-2.5 px-3 text-right">K/D</th>
                  <th className="py-2.5 px-3 text-right">ADR</th>
                  <th className="py-2.5 px-3 text-right">Score/Rnd</th>
                  <th className="py-2.5 px-3 text-right">Rating</th>
                  <th className="py-2.5 px-3 text-center">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {matchesLoading ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-xs text-muted">
                      Loading match history...
                    </td>
                  </tr>
                ) : matches.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-xs text-muted">
                      No matches match the active criteria.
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
                      <td className="py-2.5 px-3 font-medium text-foreground max-w-[160px] truncate">
                        {m.tournament_name}
                      </td>
                      <td className="py-2.5 px-3 text-muted">
                        {m.opponent_team_name || "Opponent"}
                      </td>
                      <td className="py-2.5 px-3 text-teal-accent font-medium">
                        {m.map_name}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold mr-1.5 ${
                            m.won
                              ? "bg-emerald-success/20 text-emerald-success border border-emerald-success/30"
                              : "bg-coral-alert/20 text-coral-alert border border-coral-alert/30"
                          }`}
                        >
                          {m.won ? "W" : "L"}
                        </span>
                        <span className="text-foreground">{m.score_display || "—"}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted">
                        {m.kills}/{m.deaths}/{m.assists}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-foreground">
                        {m.kd_ratio}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted">
                        {m.adr ?? "—"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted">
                        {m.score_per_round ?? "—"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-accent">
                        {m.match_rating}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="rounded border border-hairline px-2 py-0.5 text-[10px] text-muted hover:text-foreground">
                          View
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="flex items-center justify-between pt-2 text-xs text-muted">
            <span>
              Page {matchesPage} of {Math.max(1, Math.ceil(matchesTotal / 10))}
            </span>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setMatchesPage((p) => Math.max(1, p - 1))}
                disabled={matchesPage <= 1}
                className="rounded border border-hairline bg-surfaceElevated px-2.5 py-1 text-foreground disabled:opacity-40"
              >
                Previous
              </button>
              <button
                onClick={() => setMatchesPage((p) => p + 1)}
                disabled={matchesPage * 10 >= matchesTotal}
                className="rounded border border-hairline bg-surfaceElevated px-2.5 py-1 text-foreground disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
