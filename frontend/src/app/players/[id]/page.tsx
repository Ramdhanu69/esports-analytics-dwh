"use client";

import React, { use, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import RatingHistoryChart, { TrendPoint, TrendRange } from "@/components/RatingHistoryChart";
import MatchDetailDrawer from "@/components/MatchDetailDrawer";
import { apiFetch, PaginatedResult } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { prefersReducedMotion } from "@/lib/useCountUp";
import { fmtDate, fmtDec, fmtInt, fmtPct } from "@/lib/format";
import { Panel } from "@/components/ui/layout";
import { StatCard } from "@/components/ui/StatCard";
import { Tag, TextInput, buttonClass } from "@/components/ui/controls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Pagination, table, TableSkeleton } from "@/components/ui/table";
import { FormStrip } from "@/components/ui/FormStrip";
import { Meter } from "@/components/ui/Meter";
import { useToast } from "@/components/ui/Toast";
import { ChevronRightIcon, CopyIcon, StarIcon, XIcon } from "@/components/icons";

interface Profile {
  handle: string;
  real_name?: string;
  country?: string;
  primary_role?: string;
  is_flagged?: boolean;
  rank_tier?: string;
  rank_points?: number;
  game_name?: string;
}

interface Stats {
  total_matches: number;
  avg_rating: number;
  total_kills: number;
  total_deaths: number;
  total_assists?: number;
  kd_ratio: number;
  avg_headshot_rate: number;
  mvp_count: number;
  win_count: number;
  loss_count: number;
  win_rate: number;
  avg_damage_per_round: number;
  avg_score_per_round: number;
}

interface ProfileData {
  profile: Profile;
  stats: Stats;
  teams: { team_name: string }[];
}

interface MapRow {
  map_key: number;
  map_name: string;
  total_matches: number;
  win_rate: number;
  avg_rating: number;
}

interface RankPeriod {
  rank_tier: string;
  rank_points: number;
  valid_from: string | null;
  valid_to: string | null;
}

interface MatchRow {
  match_id: number;
  match_ts: string;
  tournament_name: string;
  opponent_team_name?: string;
  map_name: string;
  won: boolean;
  score_display?: string;
  kills: number;
  deaths: number;
  assists: number;
  kd_ratio: number | string;
  adr?: number | null;
  score_per_round?: number | null;
  match_rating: number | string;
}

const SECTIONS = [
  { id: "summary", label: "Overview" },
  { id: "rating", label: "Rating" },
  { id: "maps", label: "Maps and rank" },
  { id: "matches", label: "Match history" },
];

const RANGE_DAYS: Record<TrendRange, number> = { "7D": 7, "30D": 30, "90D": 90, "1Y": 365 };

export default function PlayerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const playerId = parseInt(id, 10) || 1;
  const { toast, showToast } = useToast();

  const [range, setRange] = useState<TrendRange>("1Y");
  const [mapFilter, setMapFilter] = useState<number | null>(null);
  const [matchesPage, setMatchesPage] = useState(1);
  const [openMatch, setOpenMatch] = useState<number | null>(null);
  const [watching, setWatching] = useState(false);

  const profile = useApi<ProfileData>(`/players/${playerId}`);
  const maps = useApi<MapRow[]>(`/players/${playerId}/maps`);
  const ranks = useApi<RankPeriod[]>(`/players/${playerId}/rank-history`);
  const trend = useApi<TrendPoint[]>(`/players/${playerId}/rating-trend?window=5`);
  // Recent form is always the latest ten, whatever page or map the table below shows
  const recent = useApi<PaginatedResult<MatchRow>>(`/players/${playerId}/matches?page=1&page_size=10`);
  const matches = useApi<PaginatedResult<MatchRow>>(
    `/players/${playerId}/matches?page=${matchesPage}&page_size=10${mapFilter ? `&map_id=${mapFilter}` : ""}`,
  );

  useEffect(() => {
    setMatchesPage(1);
  }, [mapFilter]);

  useEffect(() => {
    try {
      const ids: number[] = JSON.parse(localStorage.getItem("matchintel_watchlist") || "[]");
      setWatching(ids.includes(playerId));
    } catch {
      setWatching(false);
    }
  }, [playerId]);

  const p = profile.data?.profile;
  const s = profile.data?.stats;
  const team = profile.data?.teams?.[0]?.team_name;
  const handle = p?.handle ?? `Player ${playerId}`;

  const toggleWatch = () => {
    try {
      const ids: number[] = JSON.parse(localStorage.getItem("matchintel_watchlist") || "[]");
      const next = ids.includes(playerId) ? ids.filter((x) => x !== playerId) : [...ids, playerId];
      localStorage.setItem("matchintel_watchlist", JSON.stringify(next));
      setWatching(next.includes(playerId));
      showToast(next.includes(playerId) ? `Added ${handle} to your watchlist` : `Removed ${handle} from your watchlist`);
    } catch {
      showToast("Your browser blocked saving the watchlist", "error");
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Link copied");
    } catch {
      showToast("Couldn't copy the link. Copy it from the address bar instead.", "error");
    }
  };

  // Ranges count back from the player's latest match, so they work on historical data
  const points = trend.data ?? [];
  const latestTs = points.length ? new Date(points[points.length - 1].match_ts).getTime() : 0;
  const visibleTrend = points.filter((t) => latestTs - new Date(t.match_ts).getTime() <= RANGE_DAYS[range] * 86400000);

  const recentItems = recent.data?.items ?? [];
  const form = [...recentItems].reverse().map((m) => ({
    id: m.match_id,
    win: Boolean(m.won),
    detail: `${m.won ? "Win" : "Loss"} vs ${m.opponent_team_name ?? "opponent"}, ${fmtDate(m.match_ts)}`,
  }));
  const formWins = form.filter((f) => f.win).length;
  const formAvg = recentItems.length
    ? recentItems.reduce((sum, m) => sum + Number(m.match_rating), 0) / recentItems.length
    : null;

  const facts: [string, string | undefined][] = [
    ["Real name", p?.real_name],
    ["Country", p?.country],
    ["Role", p?.primary_role],
    ["Team", team],
    ["Game", p?.game_name],
    ["Rank", p?.rank_tier ? `${p.rank_tier}, ${fmtInt(p.rank_points)} points` : undefined],
  ];

  const selectedMap = maps.data?.find((m) => m.map_key === mapFilter);
  const fmt2 = (n: number) => fmtDec(n, 2);
  const fmt1 = (n: number) => fmtDec(n, 1);
  const perMatch = (total: number | undefined) =>
    s && s.total_matches ? fmtDec(Number(total ?? 0) / Number(s.total_matches), 1) : "—";

  return (
    <>
      {toast}
      <MatchDetailDrawer matchId={openMatch} onClose={() => setOpenMatch(null)} />

      <div className="route-enter space-y-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-fg-3">
          <Link href="/players" className="transition-colors duration-fast ease-standard hover:text-fg">
            Players
          </Link>
          <ChevronRightIcon size={12} />
          <span className="text-fg-2" aria-current="page">
            {handle}
          </span>
        </nav>

        {/* Identity, actions and recent form */}
        <section className="rounded-card border border-line bg-panel p-5">
          {profile.error && !profile.data ? (
            <ErrorState what="this player" message={profile.error} onRetry={profile.retry} />
          ) : (
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {p ? <h1 className="text-title font-medium text-fg">{p.handle}</h1> : <Skeleton className="h-8 w-48" />}
                  {p?.is_flagged && <Tag tone="warn">Flagged for review</Tag>}
                </div>
                <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-[13px]">
                  {facts
                    .filter(([, value]) => value)
                    .map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-[12px] text-fg-3">{label}</dt>
                        <dd className="mt-0.5 text-fg">{value}</dd>
                      </div>
                    ))}
                </dl>
              </div>

              <div className="flex shrink-0 flex-col gap-5 lg:items-end">
                <div className="flex gap-2">
                  <button type="button" onClick={toggleWatch} aria-pressed={watching} className={buttonClass("secondary")}>
                    <StarIcon size={14} filled={watching} className={watching ? "text-signal" : ""} />
                    {watching ? "Watching" : "Watch"}
                  </button>
                  <button type="button" onClick={copyLink} className={buttonClass("secondary")}>
                    <CopyIcon size={14} />
                    Copy link
                  </button>
                </div>
                {form.length > 0 && (
                  <div className="lg:text-right">
                    <p className="mb-2 text-[12px] text-fg-3">
                      Last {form.length}: {formWins} won, {form.length - formWins} lost
                    </p>
                    <FormStrip results={form} />
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        <SectionNav />

        <div id="summary" className="grid scroll-mt-32 grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Rating" value={s ? Number(s.avg_rating) : null} format={fmt2} caption="Average per match" loading={profile.initialLoading} />
          <StatCard
            label="Win rate"
            value={s ? Number(s.win_rate) : null}
            format={(n) => fmtPct(n)}
            caption={s ? `${fmtInt(s.win_count)} won, ${fmtInt(s.loss_count)} lost` : undefined}
            loading={profile.initialLoading}
          />
          <StatCard
            label="K/D ratio"
            value={s ? Number(s.kd_ratio) : null}
            format={fmt2}
            caption={s ? `${fmtInt(s.total_kills)} kills, ${fmtInt(s.total_deaths)} deaths` : undefined}
            loading={profile.initialLoading}
          />
          <StatCard label="Damage per round" value={s ? Number(s.avg_damage_per_round) : null} format={fmt1} loading={profile.initialLoading} />
          <StatCard label="Score per round" value={s ? Number(s.avg_score_per_round) : null} format={fmt1} loading={profile.initialLoading} />
          <StatCard
            label="Matches"
            value={s ? Number(s.total_matches) : null}
            caption={s ? `${fmtInt(s.mvp_count)} as match MVP` : undefined}
            loading={profile.initialLoading}
          />
        </div>

        <div id="rating" className="grid scroll-mt-32 grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            {trend.error && !trend.data ? (
              <Panel title="Rating history">
                <ErrorState what="the rating history" message={trend.error} onRetry={trend.retry} />
              </Panel>
            ) : (
              <RatingHistoryChart
                data={visibleTrend}
                range={range}
                onRangeChange={setRange}
                loading={trend.initialLoading}
                busy={trend.busy}
              />
            )}
          </div>

          <Panel title="Playstyle" description="Career averages">
            {profile.error && !s ? (
              <ErrorState what="career averages" message={profile.error} onRetry={profile.retry} />
            ) : !s ? (
              <div className="space-y-5">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-4 w-full" />
                ))}
              </div>
            ) : (
              <dl className="space-y-5 text-[13px]">
                <PlaystyleRow label="Headshot rate" value={fmtPct(s.avg_headshot_rate)}>
                  <Meter value={Number(s.avg_headshot_rate)} max={100} className="w-full" />
                </PlaystyleRow>
                <PlaystyleRow label="Win rate" value={fmtPct(s.win_rate)}>
                  <Meter value={Number(s.win_rate)} max={100} className="w-full" />
                </PlaystyleRow>
                <PlaystyleRow label="Match MVP" value={`${fmtInt(s.mvp_count)} of ${fmtInt(s.total_matches)}`}>
                  <Meter value={Number(s.mvp_count)} max={Math.max(1, Number(s.total_matches))} className="w-full" />
                </PlaystyleRow>
                <PlaystyleRow label="Kills per match" value={perMatch(s.total_kills)} />
                <PlaystyleRow label="Deaths per match" value={perMatch(s.total_deaths)} />
                {s.total_assists !== undefined && <PlaystyleRow label="Assists per match" value={perMatch(s.total_assists)} />}
              </dl>
            )}
          </Panel>
        </div>

        <div id="maps" className="grid scroll-mt-32 grid-cols-1 gap-6 lg:grid-cols-3">
          <Panel title="Maps" description="Choose a map to filter the match history" bodyClassName="px-0 pb-2 pt-3">
            {maps.error && !maps.data ? (
              <ErrorState what="map results" message={maps.error} onRetry={maps.retry} className="px-5" />
            ) : maps.initialLoading ? (
              <TableSkeleton rows={5} cols={3} />
            ) : !maps.data?.length ? (
              <EmptyState title="No map results yet" className="px-5" />
            ) : (
              <table className={table.table}>
                <thead>
                  <tr className={table.headRow}>
                    <th className={table.th}>Map</th>
                    <th className={table.thNum}>Matches</th>
                    <th className={table.thNum}>Win rate</th>
                    <th className={table.thNum}>Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {maps.data.slice(0, 6).map((m) => {
                    const selected = mapFilter === m.map_key;
                    return (
                      <tr key={m.map_key} className={`${table.row} ${selected ? "bg-raised" : ""}`}>
                        <td className={table.tdMain}>
                          <button
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setMapFilter(selected ? null : m.map_key)}
                            className={`text-left transition-colors duration-fast ease-standard hover:text-accent-ink ${
                              selected ? "font-medium text-accent-ink" : ""
                            }`}
                          >
                            {m.map_name}
                          </button>
                        </td>
                        <td className={`${table.num} text-fg-2`}>{fmtInt(m.total_matches)}</td>
                        <td className={`${table.num} text-fg`}>
                          <span className="inline-flex items-center gap-2">
                            <Meter value={Number(m.win_rate)} max={100} className="w-10" />
                            {fmtPct(m.win_rate, 0)}
                          </span>
                        </td>
                        <td className={table.tdNum}>{fmtDec(m.avg_rating)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Panel>

          <RankPanel playerId={playerId} periods={ranks.data} error={ranks.error} onRetry={ranks.retry} />

          <Panel title="Recent form" description="Latest 10 matches">
            {recent.error && !recent.data ? (
              <ErrorState what="recent matches" message={recent.error} onRetry={recent.retry} />
            ) : recent.initialLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : !recentItems.length ? (
              <EmptyState title="No matches yet" />
            ) : (
              <div className="space-y-5">
                <div className="flex items-end justify-between gap-4">
                  <FormStrip results={form} />
                  <div className="text-right">
                    <p className="font-num text-[24px] font-semibold leading-7 text-fg">{formAvg !== null ? fmtDec(formAvg) : "—"}</p>
                    <p className="text-[12px] text-fg-3">Average rating</p>
                  </div>
                </div>
                <ul className="-mx-2">
                  {recentItems.slice(0, 5).map((m) => (
                    <li key={m.match_id}>
                      <button
                        type="button"
                        onClick={() => setOpenMatch(m.match_id)}
                        className="flex h-9 w-full items-center gap-3 rounded-control px-2 text-left text-[13px] transition-colors duration-fast ease-standard hover:bg-raised"
                      >
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${m.won ? "bg-signal" : "bg-neg"}`} aria-hidden="true" />
                        <span className="sr-only">{m.won ? "Won" : "Lost"}</span>
                        <span className="min-w-0 flex-1 truncate text-fg">
                          vs {m.opponent_team_name ?? "opponent"} <span className="text-fg-3">on {m.map_name}</span>
                        </span>
                        <span className="font-num tabular-nums text-fg">{fmtDec(m.match_rating)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>
        </div>

        <Panel
          id="matches"
          className="scroll-mt-32"
          title="Match history"
          description={matches.data ? `${fmtInt(matches.data.total)} matches${selectedMap ? ` on ${selectedMap.map_name}` : ""}` : undefined}
          actions={
            selectedMap && (
              <button type="button" onClick={() => setMapFilter(null)} className={buttonClass("secondary", "sm")}>
                {selectedMap.map_name}
                <XIcon size={12} />
                <span className="sr-only">Clear map filter</span>
              </button>
            )
          }
          bodyClassName="px-0 pb-0 pt-3"
        >
          {matches.error && !matches.data ? (
            <ErrorState what="the match history" message={matches.error} onRetry={matches.retry} className="px-5" />
          ) : matches.initialLoading ? (
            <TableSkeleton rows={10} cols={8} />
          ) : !matches.data?.items.length ? (
            <EmptyState title="No matches for this filter" className="px-5" />
          ) : (
            <>
              <div className={`${table.wrap} transition-opacity duration-base ease-standard ${matches.busy ? "opacity-50" : ""}`}>
                <table className={table.table}>
                  <thead>
                    <tr className={table.headRow}>
                      <th className={table.th}>Date</th>
                      <th className={table.th}>Tournament</th>
                      <th className={table.th}>Opponent</th>
                      <th className={table.th}>Map</th>
                      <th className={table.th}>Result</th>
                      <th className={table.thNum}>K / D / A</th>
                      <th className={table.thNum}>K/D</th>
                      <th className={table.thNum}>Damage per round</th>
                      <th className={table.thNum}>Rating</th>
                      <th className={table.th}>
                        <span className="sr-only">Details</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {matches.data.items.map((m) => (
                      <tr key={m.match_id} onClick={() => setOpenMatch(m.match_id)} className={`${table.row} cursor-pointer`}>
                        <td className={table.td}>{fmtDate(m.match_ts)}</td>
                        <td className={`${table.tdMain} max-w-[220px] truncate`}>{m.tournament_name}</td>
                        <td className={table.td}>{m.opponent_team_name ?? "—"}</td>
                        <td className={table.td}>{m.map_name}</td>
                        <td className={table.td}>
                          <Tag tone={m.won ? "signal" : "neg"}>
                            {m.won ? "Won" : "Lost"}
                            {m.score_display && <span className="font-num tabular-nums text-fg">{m.score_display.replace("-", "–")}</span>}
                          </Tag>
                        </td>
                        <td className={`${table.num} text-fg-2`}>
                          {m.kills} / {m.deaths} / {m.assists}
                        </td>
                        <td className={table.tdNum}>{fmtDec(m.kd_ratio)}</td>
                        <td className={`${table.num} text-fg-2`}>{m.adr == null ? "—" : fmtDec(m.adr, 1)}</td>
                        <td className={table.tdNum}>{fmtDec(m.match_rating)}</td>
                        <td className={`${table.td} w-10`}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMatch(m.match_id);
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-control text-fg-3 transition-colors duration-fast ease-standard hover:bg-hover hover:text-fg"
                            aria-label={`Open match details, ${fmtDate(m.match_ts)} vs ${m.opponent_team_name ?? "opponent"}`}
                          >
                            <ChevronRightIcon size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={matches.data.page}
                totalPages={matches.data.total_pages}
                total={matches.data.total}
                noun="matches"
                onChange={setMatchesPage}
              />
            </>
          )}
        </Panel>
      </div>
    </>
  );
}

function PlaystyleRow({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-fg-2">{label}</dt>
        <dd className="font-num text-[14px] font-medium tabular-nums text-fg">{value}</dd>
      </div>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}

function RankPanel({
  playerId,
  periods,
  error,
  onRetry,
}: {
  playerId: number;
  periods: RankPeriod[] | undefined;
  error: string | null;
  onRetry: () => void;
}) {
  const [date, setDate] = useState("2025-06-01");
  const [lookup, setLookup] = useState<{ tier: string; points: number; date: string } | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);

  const lookUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    setLooking(true);
    setLookupError(null);
    try {
      const res = await apiFetch<{ data: { rank_tier: string; rank_points: number } }>(
        `/players/${playerId}/rank-as-of?at=${encodeURIComponent(date)}`,
      );
      setLookup({ tier: res.data.rank_tier, points: Number(res.data.rank_points), date });
    } catch (err) {
      setLookup(null);
      setLookupError(err instanceof Error ? err.message : "No rank recorded on that date");
    } finally {
      setLooking(false);
    }
  };

  return (
    <Panel title="Rank history" description="Look up the rank held on any date">
      <form onSubmit={lookUp} className="flex items-end gap-2">
        <TextInput label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="flex-1" />
        <button type="submit" disabled={looking || !date} className={buttonClass("secondary")}>
          {looking ? "Looking up" : "Look up"}
        </button>
      </form>
      <div aria-live="polite" className="min-h-[44px] pt-3 text-[13px]">
        {lookupError && <p className="text-neg">{lookupError}</p>}
        {lookup && (
          <p className="animate-fade-in text-fg-2">
            On {fmtDate(lookup.date)}:{" "}
            <span className="text-fg">
              {lookup.tier}, <span className="font-num">{fmtInt(lookup.points)}</span> points
            </span>
          </p>
        )}
      </div>

      {error && !periods ? (
        <ErrorState what="the rank history" message={error} onRetry={onRetry} />
      ) : !periods ? (
        <div className="space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      ) : periods.length === 0 ? (
        <p className="text-[13px] text-fg-3">No rank changes recorded</p>
      ) : (
        <ol className="border-t border-line">
          {periods.slice(0, 4).map((r, i) => (
            <li key={`${r.valid_from}-${i}`} className="flex items-center gap-3 border-b border-line py-2.5 text-[13px] last:border-b-0">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${i === 0 ? "bg-accent-bright" : "bg-fg-3"}`} aria-hidden="true" />
              <span className="flex-1 text-fg">{r.rank_tier}</span>
              <span className="font-num tabular-nums text-fg">{fmtInt(r.rank_points)}</span>
              <span className="w-36 text-right text-[12px] text-fg-3">
                {r.valid_to ? `${fmtDate(r.valid_from)} to ${fmtDate(r.valid_to)}` : `Since ${fmtDate(r.valid_from)}`}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

/** Links to the page's sections; the underline follows the section in view */
function SectionNav() {
  const [active, setActive] = useState(SECTIONS[0].id);
  const links = useRef(new Map<string, HTMLAnchorElement>());
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    const onScroll = () => {
      let current = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= 140) current = s.id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = SECTIONS[SECTIONS.length - 1].id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    const el = links.current.get(active);
    if (el) setBar({ left: el.offsetLeft, width: el.offsetWidth });
  }, [active]);

  const go = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <nav aria-label="Sections" className="sticky top-topbar z-20 -mx-4 border-b border-line bg-canvas px-4 md:-mx-6 md:px-6">
      <div className="relative flex gap-6 overflow-x-auto">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            ref={(el) => {
              if (el) links.current.set(s.id, el);
            }}
            href={`#${s.id}`}
            onClick={(e) => go(e, s.id)}
            aria-current={active === s.id ? "true" : undefined}
            className={`flex h-11 shrink-0 items-center text-[14px] transition-colors duration-fast ease-standard ${
              active === s.id ? "text-fg" : "text-fg-2 hover:text-fg"
            }`}
          >
            {s.label}
          </a>
        ))}
        {bar && (
          <span
            aria-hidden="true"
            className="absolute bottom-0 left-0 h-0.5 w-[100px] origin-left rounded-full bg-accent-bright transition-transform duration-base ease-standard"
            style={{ transform: `translateX(${bar.left}px) scaleX(${bar.width / 100})` }}
          />
        )}
      </div>
    </nav>
  );
}
