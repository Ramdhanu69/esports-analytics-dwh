"use client";

import React, { useState } from "react";
import AppLayout from "@/components/AppLayout";
import { DownloadIcon, CheckCircleIcon, ShieldIcon } from "@/components/icons";

interface ExportDataset {
  id: string;
  name: string;
  description: string;
  endpoint: string;
  grain: string;
  columns: string[];
}

const EXPORT_CATALOG: ExportDataset[] = [
  {
    id: "leaderboard",
    name: "Player Leaderboards & Aggregates",
    description: "Rank-ordered competitive standings with composite ratings, win rates, and K/D efficiency.",
    endpoint: "/api/v1/exports/leaderboard",
    grain: "One row per player per game with n >= 50 matches",
    columns: ["player_key", "handle", "role", "country", "total_matches", "avg_rating", "avg_kills", "kpr", "hs_pct", "win_pct"],
  },
  {
    id: "matches",
    name: "Match History & Scores",
    description: "Match-level results across tournaments, stages, maps, and duration metrics.",
    endpoint: "/api/v1/exports/matches",
    grain: "One row per match fixture with conformed dimensional keys",
    columns: ["match_id", "match_ts", "game_name", "map_name", "tournament_name", "team_a", "team_b", "team_a_score", "team_b_score", "winning_team", "duration_min"],
  },
  {
    id: "alerts",
    name: "Integrity Anomaly Audit Log",
    description: "Complete chronological log of trigger-flagged statistical outliers and reviewer determinations.",
    endpoint: "/api/v1/exports/alerts",
    grain: "One row per flagged statistical anomaly and reviewer determination",
    columns: ["alert_id", "detected_at", "game_name", "handle", "reason_code", "hs_ratio", "rating", "reviewed", "reviewed_at", "review_note"],
  },
];

export default function ExportsPage() {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = (ds: ExportDataset) => {
    setDownloadingId(ds.id);
    window.location.href = `${ds.endpoint}?limit=5000`;
    setTimeout(() => setDownloadingId(null), 2000);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Data Export &amp; API Service</h1>
            <p className="text-sm text-muted">
              Role-authorized CSV exports with guaranteed formula-injection defense and bounded downloads
            </p>
          </div>
        </div>

        {/* Security / Defense Notice */}
        <div className="rounded-lg border border-teal-accent/30 bg-teal-accent/10 p-4 text-xs text-teal-accent flex items-start space-x-3">
          <ShieldIcon className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <div>
            <strong>CSV Sanitization &amp; Security:</strong> All exports enforce strict OWASP CSV formula injection defense.
            Leading characters (<code className="font-mono">=, +, -, @, \t, \r</code>) in text fields are safely single-quote escaped.
            Downloads are bounded to 5,000 rows per batch to protect operational warehouse performance.
          </div>
        </div>

        {/* Catalog Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {EXPORT_CATALOG.map((ds) => (
            <div
              key={ds.id}
              className="rounded-lg border border-hairline bg-surface p-6 flex flex-col justify-between"
            >
              <div>
                <span className="text-[10px] font-bold font-mono uppercase text-teal-accent block mb-1">
                  Bounded Export
                </span>
                <h2 className="text-lg font-bold text-foreground">{ds.name}</h2>
                <p className="text-xs text-muted mt-2">{ds.description}</p>

                <div className="mt-4 pt-3 border-t border-hairline text-xs space-y-1.5">
                  <div>
                    <span className="text-muted block text-[11px]">Grain:</span>
                    <span className="font-mono text-foreground">{ds.grain}</span>
                  </div>
                  <div>
                    <span className="text-muted block text-[11px] mt-2">Export Schema:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {ds.columns.map((c) => (
                        <span key={c} className="rounded bg-surfaceElevated border border-hairline px-1.5 py-0.5 text-[10px] font-mono text-muted">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-3 border-t border-hairline">
                <button
                  onClick={() => handleDownload(ds)}
                  disabled={downloadingId === ds.id}
                  className="w-full flex items-center justify-center space-x-2 rounded bg-teal-accent py-2 text-xs font-bold text-canvas hover:bg-teal-accent/90 transition-colors disabled:opacity-50"
                >
                  <DownloadIcon className="h-4 w-4" />
                  <span>{downloadingId === ds.id ? "Preparing Download..." : "Download CSV"}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
