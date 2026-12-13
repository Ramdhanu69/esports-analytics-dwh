"use client";

import React, { useState } from "react";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import { hasRole, useSession } from "@/components/AppLayout";
import { fmtInt } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/layout";
import { buttonClass } from "@/components/ui/controls";
import { useToast } from "@/components/ui/Toast";
import { ChevronRightIcon, DownloadIcon, InfoIcon } from "@/components/icons";

interface ExportDataset {
  id: "leaderboard" | "matches" | "alerts";
  name: string;
  description: string;
  rows: string;
  columns: string[];
}

const LIMIT = 5000;

const DATASETS: ExportDataset[] = [
  {
    id: "leaderboard",
    name: "Leaderboard",
    description: "Players ranked by average rating, with kills per round, headshot rate and win rate",
    rows: "One row per player and game, for players with at least 50 matches",
    columns: ["player_key", "handle", "role", "country", "total_matches", "avg_rating", "avg_kills", "kpr", "hs_pct", "win_pct"],
  },
  {
    id: "matches",
    name: "Match results",
    description: "Every match with its tournament, map, teams, score, winner and length, newest first",
    rows: "One row per match",
    columns: ["match_id", "match_ts", "game_name", "map_name", "tournament_name", "team_a", "team_b", "team_a_score", "team_b_score", "winning_team", "duration_min"],
  },
  {
    id: "alerts",
    name: "Integrity alerts",
    description: "Every alert raised from match data, with the headshot ratio, rating and the review outcome",
    rows: "One row per alert",
    columns: ["alert_id", "detected_at", "game_name", "handle", "reason_code", "hs_ratio", "rating", "reviewed", "reviewed_at", "review_note"],
  },
];

export default function ExportsPage() {
  const session = useSession();
  const canExport = hasRole(session, "analyst");
  const { selectedGameId, availableGames } = useGlobalScope();
  const { toast, showToast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const gameName = availableGames.find((g) => g.game_key === selectedGameId)?.game_name;
  const query = (id: string) => `/api/v1/exports/${id}?limit=${LIMIT}${selectedGameId ? `&game_id=${selectedGameId}` : ""}`;

  /** Fetch first, so a refused or failed export shows its reason here instead of replacing the page */
  const download = async (ds: ExportDataset) => {
    setBusy(ds.id);
    setErrors((e) => ({ ...e, [ds.id]: "" }));
    try {
      const res = await fetch(query(ds.id), { credentials: "include" });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error?.message || `The server answered with HTTP ${res.status}`);
      }
      const text = await res.text();
      const rows = Math.max(0, text.split("\n").filter((l) => l.trim()).length - 1);
      const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `matchintel_${ds.id}${gameName ? `_${gameName.toLowerCase().replace(/\s+/g, "-")}` : ""}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(rows ? `Downloaded ${fmtInt(rows)} rows of ${ds.name.toLowerCase()}` : `No ${ds.name.toLowerCase()} to download yet`);
    } catch (err) {
      setErrors((e) => ({ ...e, [ds.id]: `Couldn't download: ${err instanceof Error ? err.message : "try again"}` }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {toast}
      <div className="route-enter max-w-[1040px] space-y-6">
        <PageHeader
          title="API & exports"
          description={`CSV downloads of up to ${fmtInt(LIMIT)} rows, ${gameName ? `for ${gameName}` : "across all games"}. Change the game at the top of the page`}
        />

        {!canExport && session && (
          <p className="flex items-start gap-2 text-[13px] text-fg-2">
            <InfoIcon size={16} className="mt-0.5 shrink-0 text-fg-3" />
            Exports need the analyst role or higher. Ask an admin to change your role.
          </p>
        )}

        <Panel bodyClassName="p-0">
          <ul className="divide-y divide-line">
            {DATASETS.map((ds) => (
              <li key={ds.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 max-w-[72ch]">
                  <h2 className="text-[16px] font-medium text-fg">{ds.name}</h2>
                  <p className="mt-1 text-[14px] text-fg-2">{ds.description}</p>
                  <p className="mt-1 text-[13px] text-fg-3">{ds.rows}</p>
                  <details className="group mt-3">
                    <summary className="inline-flex w-fit cursor-pointer list-none items-center gap-1 text-[13px] text-fg-2 transition-colors duration-fast ease-standard hover:text-fg [&::-webkit-details-marker]:hidden">
                      <ChevronRightIcon size={14} className="transition-transform duration-fast ease-standard group-open:rotate-90" />
                      <span className="group-open:hidden">Show {ds.columns.length} columns</span>
                      <span className="hidden group-open:inline">Hide columns</span>
                    </summary>
                    <p className="mt-2 text-[13px] leading-6 text-fg-3">{ds.columns.join(", ")}</p>
                  </details>
                  <p className="mt-3 break-all text-[12px] text-fg-3">
                    GET <span className="text-fg-2">{query(ds.id)}</span>
                  </p>
                  {errors[ds.id] && (
                    <p role="alert" className="mt-2 text-[13px] text-neg">
                      {errors[ds.id]}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => download(ds)}
                  disabled={!canExport || busy === ds.id}
                  className={buttonClass("secondary", "md", "shrink-0")}
                >
                  <DownloadIcon size={14} />
                  {busy === ds.id ? "Preparing" : "Download CSV"}
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <p className="flex max-w-[80ch] items-start gap-2 text-[13px] leading-5 text-fg-3">
          <InfoIcon size={16} className="mt-0.5 shrink-0" />
          <span>
            Cells that start with =, +, -, @, a tab or a line break get a leading apostrophe, so spreadsheets show them as text instead
            of running them as formulas. Every export is recorded in the audit log.
          </span>
        </p>
      </div>
    </>
  );
}
