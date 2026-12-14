"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useApi } from "@/lib/useApi";
import { fmtDate, fmtDec, fmtInt, fmtPct } from "@/lib/format";
import { Tag } from "@/components/ui/controls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { table } from "@/components/ui/table";
import { XIcon } from "@/components/icons";

interface MatchInfo {
  match_id: number;
  match_ts: string | null;
  stage?: string | null;
  duration_min?: number | null;
  game_name?: string;
  map_name: string;
  tournament_name: string;
  team_a_key: number;
  team_a_name: string;
  team_b_key: number;
  team_b_name: string;
  team_a_score: number;
  team_b_score: number;
  winning_team_key: number | null;
}

interface Performance {
  performance_id: number;
  player_key: number;
  handle: string;
  team_key: number;
  kills: number;
  deaths: number;
  assists: number;
  kd_ratio: number | string;
  headshot_rate: number | string;
  damage: number;
  match_rating: number | string;
  is_mvp: boolean;
}

interface MatchDetail {
  match: MatchInfo;
  performances: Performance[];
}

const CLOSE_MS = 150;
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Slides in from the right with one match's scoreboard and every player's line, grouped by team.
 * Escape, the backdrop and the close button all close it; focus stays inside while open and
 * returns to whatever opened it.
 */
export default function MatchDetailDrawer({ matchId, onClose }: { matchId: number | null; onClose: () => void }) {
  // The last match shown keeps the drawer mounted for its closing animation after matchId clears
  const [lastId, setLastId] = useState<number | null>(matchId);
  const open = matchId !== null;
  const closing = !open;
  const shownId = matchId ?? lastId;

  useEffect(() => {
    if (matchId !== null) {
      setLastId(matchId);
      return;
    }
    const t = setTimeout(() => setLastId(null), CLOSE_MS);
    return () => clearTimeout(t);
  }, [matchId]);

  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
      } else if (e.key === "Tab" && panelRef.current) {
        const items = panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [open]);

  const detail = useApi<MatchDetail>(shownId !== null ? `/matches/${shownId}` : null);

  if (shownId === null) return null;

  // The hook keeps the previous match while the next one loads, so only accept data for the match asked for
  const data = detail.data?.match.match_id === shownId ? detail.data : undefined;
  const m = data?.match;
  const perfs = data?.performances ?? [];
  const sides = m
    ? [
        { key: m.team_a_key, name: m.team_a_name, score: m.team_a_score },
        { key: m.team_b_key, name: m.team_b_name, score: m.team_b_score },
      ]
    : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`absolute inset-0 bg-canvas/70 ${closing ? "animate-fade-out" : "animate-fade-in"}`}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-drawer-title"
        className={`relative flex h-full w-full max-w-[720px] flex-col border-l border-line-strong bg-panel ${
          closing ? "animate-drawer-out" : "animate-drawer-in"
        }`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="truncate text-[13px] text-fg-2">
              {m ? [m.tournament_name, m.stage].filter(Boolean).join(", ") : "Match details"}
            </p>
            {m ? (
              <h2 id="match-drawer-title" className="mt-0.5 truncate text-[20px] font-medium text-fg">
                {m.team_a_name} vs {m.team_b_name}
              </h2>
            ) : (
              <>
                <h2 id="match-drawer-title" className="sr-only">
                  Match details
                </h2>
                <Skeleton className="mt-1.5 h-6 w-64" />
              </>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close match details"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-fg-2 transition-colors duration-fast ease-standard hover:bg-hover hover:text-fg"
          >
            <XIcon size={16} />
          </button>
        </header>

        <div className={`flex-1 overflow-y-auto transition-opacity duration-base ease-standard ${detail.busy && data ? "opacity-50" : ""}`}>
          {detail.error && !data ? (
            <ErrorState what="this match" message={detail.error} onRetry={detail.retry} className="px-5" />
          ) : !m ? (
            <div className="space-y-6 px-5 py-6">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : (
            <>
              {/* Scoreboard: the winner's score is the one lime figure */}
              <section aria-label="Final score" className="grid grid-cols-[1fr_auto_1fr] items-end gap-6 px-5 py-6">
                {sides.map((side, i) => {
                  const won = m.winning_team_key === side.key;
                  return (
                    <div key={side.key} className={i === 0 ? "order-1 text-left" : "order-3 text-right"}>
                      <p className="truncate text-[14px] text-fg-2">{side.name}</p>
                      <p
                        className={`mt-1 font-num text-[56px] font-semibold leading-none tabular-nums ${
                          won ? "text-signal" : "text-fg-3"
                        }`}
                      >
                        {side.score}
                      </p>
                      <p className="mt-2 h-4 text-[12px] text-fg-3">{won ? "Winner" : ""}</p>
                    </div>
                  );
                })}
                <p className="order-2 pb-7 text-center text-[13px] text-fg-3">{m.map_name}</p>
              </section>

              <dl className="grid grid-cols-3 gap-x-6 gap-y-3 border-y border-line px-5 py-4 text-[13px]">
                {(
                  [
                    ["Date", fmtDate(m.match_ts)],
                    ["Length", m.duration_min ? `${fmtInt(m.duration_min)} min` : "—"],
                    ["Game", m.game_name ?? "—"],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[12px] text-fg-3">{label}</dt>
                    <dd className="mt-0.5 text-fg">{value}</dd>
                  </div>
                ))}
              </dl>

              {sides.map((side) => {
                const rows = perfs.filter((p) => p.team_key === side.key);
                if (!rows.length) return null;
                const won = m.winning_team_key === side.key;
                return (
                  <section key={side.key} aria-labelledby={`side-${side.key}`} className="pt-5 last:pb-5">
                    <div className="flex items-center justify-between px-5 pb-2">
                      <h3 id={`side-${side.key}`} className="text-[14px] font-medium text-fg">
                        {side.name}
                      </h3>
                      <Tag tone={won ? "signal" : "neg"}>{won ? "Won" : "Lost"}</Tag>
                    </div>
                    <div className={table.wrap}>
                      <table className={table.table}>
                        <thead>
                          <tr className={table.headRow}>
                            <th className={table.th}>Player</th>
                            <th className={table.thNum}>K / D / A</th>
                            <th className={table.thNum}>K/D</th>
                            <th className={table.thNum}>Headshots</th>
                            <th className={table.thNum}>Damage</th>
                            <th className={table.thNum}>Rating</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((p) => (
                            <tr key={p.performance_id} className={table.row}>
                              <td className={table.tdMain}>
                                <span className="inline-flex items-center gap-3">
                                  <Link
                                    href={`/players/${p.player_key}`}
                                    className="transition-colors duration-fast ease-standard hover:text-accent-ink"
                                  >
                                    {p.handle}
                                  </Link>
                                  {p.is_mvp && <Tag tone="accent">MVP</Tag>}
                                </span>
                              </td>
                              <td className={`${table.num} text-fg-2`}>
                                {p.kills} / {p.deaths} / {p.assists}
                              </td>
                              <td className={table.tdNum}>{fmtDec(p.kd_ratio)}</td>
                              <td className={`${table.num} text-fg-2`}>{fmtPct(p.headshot_rate, 0)}</td>
                              <td className={`${table.num} text-fg-2`}>{fmtInt(p.damage)}</td>
                              <td className={table.tdNum}>{fmtDec(p.match_rating)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                );
              })}

              {!perfs.length && (
                <EmptyState title="No player statistics for this match" className="px-5">
                  Only the team scores were recorded, as with matches added by CSV import.
                </EmptyState>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
