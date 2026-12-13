"use client";

import React, { useState } from "react";
import { PageHeader, Panel } from "@/components/ui/layout";
import { Segmented } from "@/components/ui/Segmented";
import { table } from "@/components/ui/table";

type Kind = "fact" | "dimension" | "view";

interface TableDoc {
  name: string;
  kind: Kind;
  grain: string;
  partitioning?: string;
  description: string;
  columns: string[];
}

/** Mirrors sql/01_dimensions.sql, sql/02_facts_partitioned.sql and sql/06_materialized_views.sql */
const SCHEMA: TableDoc[] = [
  {
    name: "fact_match",
    kind: "fact",
    grain: "One row per match",
    partitioning: "Monthly range partitions on match_ts from November 2024 to October 2026, plus a default partition, e.g. fact_match_2025_05",
    description: "Who played, who won, the score, rounds, length and tournament stage of every match.",
    columns: ["match_id", "match_ts", "time_key", "tournament_key", "game_key", "map_key", "team1_key", "team2_key", "winner_team_key", "team1_score", "team2_score", "total_rounds", "duration_min", "stage"],
  },
  {
    name: "fact_player_performance",
    kind: "fact",
    grain: "One row per player per match, ten for each 5v5 match",
    partitioning: "Monthly range partitions on match_ts, matching fact_match, e.g. fact_player_performance_2025_05",
    description: "Each player's kills, deaths, assists, headshots, damage, score, rating, rank point change and MVP flag in a match.",
    columns: ["perf_id", "match_id", "match_ts", "time_key", "player_key", "team_key", "game_key", "map_key", "tournament_key", "kills", "deaths", "assists", "headshots", "damage", "score", "rounds_played", "rating", "expected_win_prob", "rank_points_delta", "is_mvp", "result"],
  },
  {
    name: "dim_game",
    kind: "dimension",
    grain: "One row per game title",
    description: "Game name, genre, publisher and team format.",
    columns: ["game_key", "game_name", "genre", "publisher", "mode"],
  },
  {
    name: "dim_player",
    kind: "dimension",
    grain: "One row per player",
    description: "Handle, real name, country, age, role, join date, starting rank points and whether the player is flagged.",
    columns: ["player_key", "gamer_tag", "real_name", "country", "age", "role", "join_date", "is_flagged", "initial_rank_points"],
  },
  {
    name: "dim_team",
    kind: "dimension",
    grain: "One row per team",
    description: "Team name, country, region and founding year.",
    columns: ["team_key", "team_name", "country", "region", "founded_year"],
  },
  {
    name: "dim_map",
    kind: "dimension",
    grain: "One row per map of a game",
    description: "Map name and type, tied to the game it belongs to.",
    columns: ["map_key", "map_name", "game_key", "map_type"],
  },
  {
    name: "dim_tournament",
    kind: "dimension",
    grain: "One row per tournament",
    description: "Tier S, A or B, prize pool in rupees, region and dates.",
    columns: ["tournament_key", "tournament_name", "tier", "prize_pool_inr", "region", "start_date", "end_date"],
  },
  {
    name: "dim_time",
    kind: "dimension",
    grain: "One row per hour",
    description: "Date, hour, weekday, week, month, quarter, year, weekend flag and season, for rolling up and drilling down.",
    columns: ["time_key", "full_date", "hour", "day_name", "week", "month", "month_name", "quarter", "year", "is_weekend", "season"],
  },
  {
    name: "mv_leaderboard",
    kind: "view",
    grain: "One row per player and game, for players with at least 50 matches",
    description: "Precomputed averages and a per-game rank, refreshed concurrently after each import.",
    columns: ["game_key", "player_key", "gamer_tag", "role", "country", "matches", "avg_rating", "avg_kills", "kpr", "hs_pct", "win_pct", "rnk"],
  },
];

const KIND_LABEL: Record<Kind, string> = { fact: "Fact tables", dimension: "Dimensions", view: "Materialized view" };
const KIND_SINGULAR: Record<Kind, string> = { fact: "Fact table", dimension: "Dimension", view: "Materialized view" };

const QUERIES = [
  {
    title: "Roll-up",
    text: "Match counts by year, then month, then game, with subtotals at each level. Drilling down reads the same result from the top.",
    sql: `SELECT dt.year, dt.month, dg.game_name,
       COUNT(DISTINCT fm.match_id) AS matches
FROM fact_match fm
JOIN dim_time dt ON fm.time_key = dt.time_key
JOIN dim_game dg ON fm.game_key = dg.game_key
GROUP BY ROLLUP (dt.year, dt.month, dg.game_name);`,
  },
  {
    title: "Slice and dice",
    text: "Fix one game and one map, then compare players who played at least five matches there.",
    sql: `SELECT dp.gamer_tag, AVG(fp.rating) AS avg_rating
FROM fact_player_performance fp
JOIN dim_player dp ON fp.player_key = dp.player_key
JOIN dim_map dm ON fp.map_key = dm.map_key
WHERE fp.game_key = 1 AND dm.map_name = 'Bind'
GROUP BY dp.gamer_tag
HAVING COUNT(*) >= 5;`,
  },
];

// Median ms from delivery/evidence/benchmark_results.csv
const CONFIGS = ["Baseline", "Indexed", "Partitioned", "Materialized view"];
const BENCHMARKS: [string, number[]][] = [
  ["Leaderboard top 10", [8.999, 6.491, 9.023, 0.103]],
  ["10-match moving average", [5.035, 0.808, 2.06, 1.446]],
  ["Team win rate by map", [3.529, 2.453, 5.147, 0.103]],
];

type Tab = "schema" | "queries" | "benchmarks";
const TABS: { value: Tab; label: string }[] = [
  { value: "schema", label: "Schema" },
  { value: "queries", label: "Example queries" },
  { value: "benchmarks", label: "Benchmarks" },
];

export default function WarehousePage() {
  const [tab, setTab] = useState<Tab>("schema");
  const [selected, setSelected] = useState("fact_player_performance");
  const doc = SCHEMA.find((d) => d.name === selected) ?? SCHEMA[0];
  const joins = doc.columns
    .filter((c) => c.endsWith("_key") && c !== `${doc.name.replace(/^dim_/, "")}_key`)
    .map((c) => `dim_${c.replace(/^(team1|team2|winner_team)_key$/, "team_key").replace(/_key$/, "")}`)
    .filter((d, i, all) => d !== doc.name && SCHEMA.some((s) => s.name === d) && all.indexOf(d) === i);

  return (
    <div className="route-enter space-y-6">
      <PageHeader
        title="Warehouse"
        description="A PostgreSQL galaxy schema: two fact tables share six dimensions, facts are partitioned by month, and four materialized views serve the dashboards"
      />

      <Segmented label="Section" options={TABS} value={tab} onChange={setTab} />

      {tab === "schema" && (
        <div key="schema" className="grid animate-fade-in grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
          <Panel bodyClassName="p-2">
            <nav aria-label="Tables" className="space-y-3">
              {(["fact", "dimension", "view"] as Kind[]).map((kind) => (
                <div key={kind}>
                  <p className="px-3 pb-1 pt-2 text-[12px] text-fg-3">{KIND_LABEL[kind]}</p>
                  {SCHEMA.filter((t) => t.kind === kind).map((t) => (
                    <button
                      key={t.name}
                      type="button"
                      aria-pressed={selected === t.name}
                      onClick={() => setSelected(t.name)}
                      className={`flex h-8 w-full items-center rounded-control px-3 text-left font-mono text-[12px] transition-colors duration-fast ease-standard ${
                        selected === t.name ? "bg-raised text-fg shadow-[inset_2px_0_0_var(--c-accent-bright)]" : "text-fg-2 hover:bg-raised hover:text-fg"
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              ))}
            </nav>
          </Panel>

          <Panel key={doc.name} className="animate-fade-in">
            <p className="text-[13px] text-fg-3">{KIND_SINGULAR[doc.kind]}</p>
            <h2 className="mt-0.5 break-all font-mono text-[18px] text-fg">{doc.name}</h2>
            <p className="mt-3 max-w-[72ch] text-[14px] leading-6 text-fg-2">{doc.description}</p>

            <dl className="mt-5 divide-y divide-line border-t border-line">
              <Fact term="Grain">{doc.grain}</Fact>
              {doc.partitioning && <Fact term="Partitioning">{doc.partitioning}</Fact>}
              {joins.length > 0 && (
                <Fact term="Joins to">
                  <span className="flex flex-wrap gap-x-3 gap-y-1">
                    {joins.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSelected(d)}
                        className="font-mono text-[12px] text-accent-ink transition-colors duration-fast ease-standard hover:text-fg"
                      >
                        {d}
                      </button>
                    ))}
                  </span>
                </Fact>
              )}
              <Fact term={`Columns (${doc.columns.length})`}>
                <span className="grid grid-cols-1 gap-x-6 gap-y-1 font-mono text-[12px] text-fg-2 sm:grid-cols-2 xl:grid-cols-3">
                  {doc.columns.map((c) => (
                    <span key={c}>{c}</span>
                  ))}
                </span>
              </Fact>
            </dl>
          </Panel>
        </div>
      )}

      {tab === "queries" && (
        <div key="queries" className="grid animate-fade-in grid-cols-1 gap-6 xl:grid-cols-2">
          {QUERIES.map((q) => (
            <Panel key={q.title} title={q.title} description={q.text}>
              <pre className="overflow-x-auto rounded-control border border-line bg-canvas p-4 font-mono text-[12px] leading-5 text-fg-2">
                {q.sql}
              </pre>
            </Panel>
          ))}
        </div>
      )}

      {tab === "benchmarks" && (
        <Panel
          key="benchmarks"
          className="animate-fade-in"
          title="Query benchmarks"
          description="Median time in milliseconds, recorded by scripts/benchmark.py on the author's local PostgreSQL 18.6. Lower is faster. The fastest setup for each query is highlighted, and speed-up compares it with the baseline"
          bodyClassName="p-0 pt-3"
        >
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr className={table.headRow}>
                  <th className={table.th}>Query</th>
                  {CONFIGS.map((c) => (
                    <th key={c} className={table.thNum}>
                      {c}
                    </th>
                  ))}
                  <th className={table.thNum}>Speed-up</th>
                </tr>
              </thead>
              <tbody>
                {BENCHMARKS.map(([name, ms]) => {
                  const best = Math.min(...ms);
                  return (
                    <tr key={name} className={table.row}>
                      <td className={table.tdMain}>{name}</td>
                      {ms.map((v, i) => (
                        <td key={CONFIGS[i]} className={`${table.num} ${v === best ? "text-signal" : "text-fg-2"}`}>
                          {v.toFixed(3)}
                        </td>
                      ))}
                      <td className={table.tdNum}>{(ms[0] / best).toFixed(1)}×</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[140px_1fr] sm:gap-6">
      <dt className="text-[13px] text-fg-3">{term}</dt>
      <dd className="text-[14px] leading-6 text-fg-2">{children}</dd>
    </div>
  );
}
