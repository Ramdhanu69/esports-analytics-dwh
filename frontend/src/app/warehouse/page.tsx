"use client";

import React, { useState } from "react";
import AppLayout from "@/components/AppLayout";
import { DatabaseIcon, CheckCircleIcon, RefreshCwIcon, DownloadIcon } from "@/components/icons";

interface DimensionDoc {
  name: string;
  type: "DIMENSION" | "FACT" | "MATERIALIZED VIEW";
  grain: string;
  partitioning?: string;
  description: string;
  columns: string[];
}

const WAREHOUSE_SCHEMA: DimensionDoc[] = [
  {
    name: "dim_game",
    type: "DIMENSION",
    grain: "One row per supported competitive esports title",
    description: "Conformed dimension defining game title, publisher, and standard competitive ruleset.",
    columns: ["game_key", "game_name", "genre", "publisher", "mode"],
  },
  {
    name: "dim_player",
    type: "DIMENSION",
    grain: "One row per professional player entity",
    description: "Conformed dimension tracking handle, real identity, country, and primary tactical role.",
    columns: ["player_key", "gamer_tag", "real_name", "country", "age", "role", "is_flagged"],
  },
  {
    name: "dim_team",
    type: "DIMENSION",
    grain: "One row per professional franchise",
    description: "Conformed dimension tracking organization name, home region, and founding year.",
    columns: ["team_key", "team_name", "country", "region", "founded_year"],
  },
  {
    name: "dim_map",
    type: "DIMENSION",
    grain: "One row per competitive map pool location",
    description: "Conformed map layout dimension linking each map to its supported competitive game.",
    columns: ["map_key", "map_name", "game_key", "map_type"],
  },
  {
    name: "dim_tournament",
    type: "DIMENSION",
    grain: "One row per sanctioned competitive tournament",
    description: "Tier S/A/B classification, INR prize pool distribution, and schedule intervals.",
    columns: ["tournament_key", "tournament_name", "tier", "prize_pool_inr", "region", "start_date", "end_date"],
  },
  {
    name: "dim_time",
    type: "DIMENSION",
    grain: "One row per hour",
    description: "Conformed temporal dimension providing day, week, month, quarter, and year hierarchies.",
    columns: ["time_key", "full_date", "hour", "day_name", "week", "month", "month_name", "quarter", "year", "is_weekend", "season"],
  },
  {
    name: "fact_match",
    type: "FACT",
    grain: "One row per completed competitive match fixture",
    partitioning: "Monthly partitioned by match_ts (e.g., fact_match_2025_05)",
    description: "Match-level facts: teams, winner, rounds, duration, and tournament stage.",
    columns: ["match_id", "match_ts", "tournament_key", "game_key", "map_key", "team1_key", "team2_key", "winner_team_key", "team1_score", "team2_score", "total_rounds", "duration_min"],
  },
  {
    name: "fact_player_performance",
    type: "FACT",
    grain: "One row per player per completed match (10 rows per 5v5 fixture)",
    partitioning: "Monthly partitioned by match_ts (e.g., fact_player_perf_2025_05)",
    description: "Granular telemetry: kills, deaths, assists, headshots, damage, rating, and MVP status.",
    columns: ["perf_id", "match_id", "match_ts", "player_key", "team_key", "game_key", "map_key", "kills", "deaths", "assists", "headshots", "damage", "score", "rounds_played", "rating", "is_mvp"],
  },
  {
    name: "mv_leaderboard",
    type: "MATERIALIZED VIEW",
    grain: "Aggregated player leaderboard statistics with indexes",
    description: "Pre-aggregated composite rating, win rates, and K/D efficiency with fast index scans.",
    columns: ["player_key", "game_key", "gamer_tag", "role", "country", "matches", "avg_rating", "avg_kills", "kpr", "hs_pct", "win_pct"],
  },
];

// Medians from delivery/evidence/benchmark_results.csv
const BENCHMARKS = [
  ["Leaderboard Top 10", "8.999", "6.491", "9.023", "0.103"],
  ["10-Match Moving Avg", "5.035", "0.808", "2.060", "1.446"],
  ["Team Map Win Rate", "3.529", "2.453", "5.147", "0.103"],
];

export default function WarehouseOlapPage() {
  const [selectedEntity, setSelectedEntity] = useState<string>("fact_player_performance");
  const [activeTab, setActiveTab] = useState<"schema" | "olap" | "benchmarks">("schema");

  const currentDoc = WAREHOUSE_SCHEMA.find((d) => d.name === selectedEntity) || WAREHOUSE_SCHEMA[0];

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Warehouse Architecture &amp; OLAP Lineage
            </h1>
            <p className="text-sm text-muted">
              Galaxy schema (two facts, six shared dimensions), monthly range partitioning, and verified execution benchmarks
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <span className="font-mono text-xs bg-teal-accent/10 border border-teal-accent/30 text-teal-accent px-2.5 py-1 rounded">
              PostgreSQL
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex space-x-2 border-b border-hairline pb-2 text-xs font-semibold">
          {[
            { id: "schema", label: "Schema Explorer & Data Lineage" },
            { id: "olap", label: "OLAP Operations (Roll-up / Drill / Slice / Dice)" },
            { id: "benchmarks", label: "Recorded Benchmarks" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`rounded px-3 py-1.5 transition-colors ${
                activeTab === t.id
                  ? "bg-teal-accent text-canvas font-bold"
                  : "text-muted hover:text-foreground hover:bg-surface"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Schema Explorer */}
        {activeTab === "schema" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Entity List */}
            <div className="rounded-lg border border-hairline bg-surface p-4 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-2">
                Warehouse Tables &amp; Views
              </span>
              {WAREHOUSE_SCHEMA.map((tbl) => (
                <button
                  key={tbl.name}
                  onClick={() => setSelectedEntity(tbl.name)}
                  className={`w-full text-left rounded p-2.5 text-xs transition-colors flex items-center justify-between ${
                    selectedEntity === tbl.name
                      ? "bg-teal-accent/20 border border-teal-accent/40 font-bold text-teal-accent"
                      : "bg-surfaceElevated hover:bg-surface text-foreground border border-transparent"
                  }`}
                >
                  <span className="font-mono">{tbl.name}</span>
                  <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-background font-mono text-muted">
                    {tbl.type.slice(0, 3)}
                  </span>
                </button>
              ))}
            </div>

            {/* Entity Details Card */}
            <div className="md:col-span-2 rounded-lg border border-hairline bg-surface p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-hairline pb-3">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-teal-accent block">
                    {currentDoc.type}
                  </span>
                  <h2 className="text-xl font-bold font-mono text-foreground">{currentDoc.name}</h2>
                </div>
                {currentDoc.partitioning && (
                  <span className="rounded bg-teal-accent/10 border border-teal-accent/30 text-teal-accent px-2 py-0.5 text-[10px] font-mono">
                    Partitioned Fact
                  </span>
                )}
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="font-semibold text-muted block">Grain Specification:</span>
                  <p className="text-foreground mt-0.5">{currentDoc.grain}</p>
                </div>

                <div>
                  <span className="font-semibold text-muted block">Architectural Purpose:</span>
                  <p className="text-foreground mt-0.5">{currentDoc.description}</p>
                </div>

                {currentDoc.partitioning && (
                  <div>
                    <span className="font-semibold text-muted block">Partition Scheme:</span>
                    <p className="font-mono text-teal-accent mt-0.5">{currentDoc.partitioning}</p>
                  </div>
                )}

                <div>
                  <span className="font-semibold text-muted block mb-1.5">Conformed Attributes:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {currentDoc.columns.map((c) => (
                      <span key={c} className="rounded bg-surfaceElevated border border-hairline px-2 py-0.5 font-mono text-[11px] text-foreground">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: OLAP Demonstrations */}
        {activeTab === "olap" && (
          <div className="space-y-4">
            <div className="rounded-lg border border-hairline bg-surface p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase text-foreground">
                Conformed Multi-Dimensional Operations
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded border border-hairline bg-surfaceElevated p-4">
                  <h3 className="font-bold text-teal-accent mb-1 font-mono">1. Roll-up &amp; Drill-down</h3>
                  <p className="text-muted">
                    Navigating between high-level tournament aggregates, individual map performances, down to per-round player telemetry.
                  </p>
                  <pre className="mt-2 p-2 rounded bg-background font-mono text-[10px] text-foreground overflow-x-auto">
{`SELECT dt.year, dt.month, dg.game_name,
       COUNT(DISTINCT fm.match_id) AS matches
FROM fact_match fm
JOIN dim_time dt ON fm.time_key = dt.time_key
JOIN dim_game dg ON fm.game_key = dg.game_key
GROUP BY ROLLUP (dt.year, dt.month, dg.game_name);`}
                  </pre>
                </div>

                <div className="rounded border border-hairline bg-surfaceElevated p-4">
                  <h3 className="font-bold text-teal-accent mb-1 font-mono">2. Slice &amp; Dice</h3>
                  <p className="text-muted">
                    Filtering on specific dimensional coordinates (e.g. game = Aether Strike, map = Bind) across temporal intervals.
                  </p>
                  <pre className="mt-2 p-2 rounded bg-background font-mono text-[10px] text-foreground overflow-x-auto">
{`SELECT dp.gamer_tag, AVG(fp.rating) as avg_rating
FROM fact_player_performance fp
JOIN dim_player dp ON fp.player_key = dp.player_key
JOIN dim_map dm ON fp.map_key = dm.map_key
WHERE fp.game_key = 1 AND dm.map_name = 'Bind'
GROUP BY dp.gamer_tag HAVING COUNT(*) >= 5;`}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Benchmarks */}
        {activeTab === "benchmarks" && (
          <div className="rounded-lg border border-hairline bg-surface p-6 space-y-4">
            <h2 className="text-sm font-bold uppercase text-foreground">
              Recorded Query Benchmarks
            </h2>
            <p className="text-xs text-muted">
              Median query time in ms, recorded by scripts/benchmark.py on the author&apos;s local PostgreSQL 18.6.
            </p>
            <div className="overflow-x-auto rounded border border-hairline">
              <table className="w-full text-left text-xs">
                <thead className="bg-surfaceElevated border-b border-hairline text-muted font-medium">
                  <tr>
                    {["Workload", "Baseline", "Indexed", "Partitioned", "Materialized view"].map((h) => (
                      <th key={h} className="py-2.5 px-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline font-mono">
                  {BENCHMARKS.map((row) => (
                    <tr key={row[0]}>
                      {row.map((cell, i) => (
                        <td key={i} className="py-2.5 px-3 text-foreground">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
