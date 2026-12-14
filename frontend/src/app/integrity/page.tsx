"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch, PaginatedResult } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import { ALERTS_CHANGED_EVENT, hasRole, useSession } from "@/components/AppLayout";
import { fmtDate, fmtDec, fmtInt, fmtPct } from "@/lib/format";
import { FilterBar, PageHeader, Panel } from "@/components/ui/layout";
import { Segmented } from "@/components/ui/Segmented";
import { Tag, buttonClass } from "@/components/ui/controls";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pagination, table, TableSkeleton } from "@/components/ui/table";
import { useToast } from "@/components/ui/Toast";
import { InfoIcon, XIcon } from "@/components/icons";

interface Alert {
  anomaly_id: number;
  match_id: number;
  player_key: number;
  handle: string;
  game_name?: string;
  anomaly_type: string;
  metric_value: number | string;
  match_rating: number | string;
  status: "PENDING" | "REVIEWED";
  logged_at: string | null;
  reviewer_notes: string | null;
}

type StatusFilter = "PENDING" | "REVIEWED" | "";

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "PENDING", label: "Waiting" },
  { value: "REVIEWED", label: "Reviewed" },
  { value: "", label: "All" },
];

const SIGNALS: Record<string, string> = {
  HIGH_HEADSHOT_RATE: "High headshot rate",
  EXTREME_RATING: "Extreme rating",
};

/** "HIGH_HEADSHOT_RATE,EXTREME_RATING" -> "High headshot rate, extreme rating" */
function signalLabel(code: string): string {
  const parts = code.split(",").map((c) => SIGNALS[c.trim()] ?? c.trim().toLowerCase().replace(/_/g, " "));
  const text = parts.join(", ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The API sends the headshot ratio as a fraction of kills */
const headshotPct = (v: number | string) => fmtPct(Number(v) * 100, 0);

export default function IntegrityAlertsPage() {
  const session = useSession();
  const canReview = hasRole(session, "reviewer");
  const { selectedGameId, availableGames } = useGlobalScope();
  const { toast, showToast } = useToast();

  const [status, setStatus] = useState<StatusFilter>("PENDING");
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<Alert | null>(null);

  const alerts = useApi<PaginatedResult<Alert>>(
    `/alerts?page=${page}&page_size=25${status ? `&status=${status}` : ""}${selectedGameId ? `&game_id=${selectedGameId}` : ""}`,
  );

  useEffect(() => {
    setPage(1);
  }, [status, selectedGameId]);

  const gameName = availableGames.find((g) => g.game_key === selectedGameId)?.game_name;
  // With no rows on screen, a reload or a failure must not read as "no alerts"
  const noRows = !alerts.data?.items.length;
  const loading = noRows && alerts.loading;
  const failed = noRows && Boolean(alerts.error);
  const total = loading || failed ? undefined : alerts.data?.total;
  const heading =
    total === undefined
      ? "Statistical signals from match data, waiting for a person to look at them"
      : status === "PENDING"
        ? `${fmtInt(total)} alerts waiting for review${gameName ? ` in ${gameName}` : ""}`
        : status === "REVIEWED"
          ? `${fmtInt(total)} reviewed alerts${gameName ? ` in ${gameName}` : ""}`
          : `${fmtInt(total)} alerts${gameName ? ` in ${gameName}` : ""}`;

  // The reviewed row leaves the Waiting list, so focus moves on to the next row's Review button
  const tableRef = useRef<HTMLDivElement>(null);
  const refocus = useRef<{ index: number; stale: PaginatedResult<Alert> | undefined } | null>(null);
  useEffect(() => {
    const pending = refocus.current;
    if (!pending || alerts.busy || alerts.data === pending.stale) return;
    refocus.current = null;
    const buttons = tableRef.current?.querySelectorAll<HTMLButtonElement>("tbody button");
    if (buttons?.length) buttons[Math.min(pending.index, buttons.length - 1)].focus();
  }, [alerts.data, alerts.busy]);

  const onReviewed = (alert: Alert) => {
    refocus.current = {
      index: Math.max(0, alerts.data?.items.findIndex((a) => a.anomaly_id === alert.anomaly_id) ?? 0),
      stale: alerts.data,
    };
    setReviewing(null);
    showToast(`Review saved for ${alert.handle}`);
    window.dispatchEvent(new Event(ALERTS_CHANGED_EVENT));
    alerts.retry();
  };

  return (
    <>
      {toast}
      <ReviewDialog alert={reviewing} onClose={() => setReviewing(null)} onSaved={onReviewed} />

      <div className="route-enter space-y-6">
        <PageHeader title="Integrity alerts" description={heading} />

        <p className="flex max-w-[72ch] items-start gap-2 text-[13px] leading-5 text-fg-2">
          <InfoIcon size={16} className="mt-0.5 shrink-0 text-fg-3" />
          <span>
            An alert is raised when a player lands more than 75% headshots over at least 15 kills, or a match rating above 2.50.
            These are statistical signals that show where to look, not proof of cheating.
          </span>
        </p>

        <FilterBar>
          <Segmented label="Status" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        </FilterBar>

        <Panel bodyClassName="p-0">
          {failed ? (
            <ErrorState what="alerts" message={alerts.error} onRetry={alerts.retry} className="px-5" />
          ) : loading ? (
            <TableSkeleton rows={10} cols={7} />
          ) : !alerts.data?.items.length ? (
            <EmptyState
              title={status === "PENDING" ? "Nothing waiting for review" : "No alerts here"}
              className="px-5"
            >
              {status === "PENDING" ? "New alerts appear here when match data crosses a threshold." : "Choose another status to see more."}
            </EmptyState>
          ) : (
            <>
              <div ref={tableRef} className={`${table.wrap} transition-opacity duration-base ease-standard ${alerts.busy ? "opacity-50" : ""}`}>
                <table className={table.table}>
                  <thead>
                    <tr className={table.headRow}>
                      <th className={table.th}>Detected</th>
                      <th className={table.th}>Player</th>
                      <th className={table.th}>Game</th>
                      <th className={table.th}>Signal</th>
                      <th className={table.thNum}>Headshots</th>
                      <th className={table.thNum}>Rating</th>
                      <th className={table.th}>Status</th>
                      <th className={table.th}>
                        <span className="sr-only">Review</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {alerts.data.items.map((a) => (
                      <tr key={a.anomaly_id} className={table.row}>
                        <td className={table.td}>{fmtDate(a.logged_at)}</td>
                        <td className={table.tdMain}>
                          <Link href={`/players/${a.player_key}`} className="transition-colors duration-fast ease-standard hover:text-accent-ink">
                            {a.handle}
                          </Link>
                        </td>
                        <td className={table.td}>{a.game_name ?? "—"}</td>
                        <td className={table.td}>{signalLabel(a.anomaly_type)}</td>
                        <td className={table.tdNum}>{headshotPct(a.metric_value)}</td>
                        <td className={table.tdNum}>{fmtDec(a.match_rating)}</td>
                        <td className={table.td}>
                          <Tag tone={a.status === "PENDING" ? "warn" : "neutral"}>{a.status === "PENDING" ? "Waiting" : "Reviewed"}</Tag>
                        </td>
                        <td className={`${table.td} w-40 text-right`}>
                          {a.status === "PENDING" ? (
                            canReview ? (
                              <button type="button" onClick={() => setReviewing(a)} className={buttonClass("secondary", "sm")}>
                                Review
                              </button>
                            ) : null
                          ) : (
                            <span className="block max-w-[160px] truncate text-[12px] text-fg-3" title={a.reviewer_notes ?? undefined}>
                              {a.reviewer_notes || "No note"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={alerts.data.page}
                totalPages={alerts.data.total_pages}
                total={alerts.data.total}
                noun="alerts"
                onChange={setPage}
              />
            </>
          )}
        </Panel>
      </div>
    </>
  );
}

const DECISIONS = [
  { value: "REVIEWED_NO_CONCLUSION", label: "No conclusion", hint: "Nothing found either way. Clears the alert for now." },
  { value: "REVIEWED_BENIGN", label: "Benign", hint: "Explained by skill, role or setup." },
  { value: "ESCALATED", label: "Escalate", hint: "Sends it to the integrity committee for a closer look." },
] as const;

const CLOSE_MS = 150;
const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Centered dialog: pops in, keeps focus inside, returns it to the Review button, and shows errors inline */
function ReviewDialog({
  alert,
  onClose,
  onSaved,
}: {
  alert: Alert | null;
  onClose: () => void;
  onSaved: (alert: Alert) => void;
}) {
  const [last, setLast] = useState<Alert | null>(alert);
  const shown = alert ?? last;
  const closing = !alert;
  const [decision, setDecision] = useState<string>(DECISIONS[0].value);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (alert) {
      setLast(alert);
      setDecision(DECISIONS[0].value);
      setNote("");
      setError(null);
      return;
    }
    const t = setTimeout(() => setLast(null), CLOSE_MS);
    return () => clearTimeout(t);
  }, [alert]);

  const open = alert !== null;
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
      } else if (e.key === "Tab" && panelRef.current) {
        const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
          (el) => !(el instanceof HTMLInputElement && el.type === "radio" && !el.checked),
        );
        if (!items.length) return;
        const first = items[0];
        const lastItem = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          lastItem.focus();
        } else if (!e.shiftKey && document.activeElement === lastItem) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [open]);

  if (!shown) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (note.trim().length < 3) {
      setError("Add a note of at least 3 characters explaining the decision");
      noteRef.current?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/alerts/${shown.anomaly_id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, note: note.trim() }),
      });
      onSaved(shown);
    } catch (err) {
      setError(err instanceof Error ? `Couldn't save the review: ${err.message}` : "Couldn't save the review. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`absolute inset-0 bg-canvas/70 ${closing ? "animate-fade-out" : "animate-fade-in"}`}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        className={`relative w-full max-w-[520px] rounded-sheet border border-line-strong bg-panel ${
          closing ? "animate-fade-out" : "animate-pop-in"
        }`}
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-5">
          <div>
            <h2 id="review-title" className="text-[16px] font-medium text-fg">
              Review alert
            </h2>
            <p className="mt-0.5 text-[13px] text-fg-2">
              {shown.handle}, {fmtDate(shown.logged_at)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-control text-fg-2 transition-colors duration-fast ease-standard hover:bg-hover hover:text-fg"
          >
            <XIcon size={16} />
          </button>
        </header>

        <dl className="mx-5 mt-4 grid grid-cols-3 gap-4 rounded-control border border-line bg-raised px-4 py-3 text-[13px]">
          <div className="col-span-3 sm:col-span-1">
            <dt className="text-[12px] text-fg-3">Signal</dt>
            <dd className="mt-0.5 text-fg">{signalLabel(shown.anomaly_type)}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-fg-3">Headshots</dt>
            <dd className="mt-0.5 font-num text-[16px] text-fg">{headshotPct(shown.metric_value)}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-fg-3">Rating</dt>
            <dd className="mt-0.5 font-num text-[16px] text-fg">{fmtDec(shown.match_rating)}</dd>
          </div>
        </dl>

        <form onSubmit={submit} className="px-5 pb-5 pt-4">
          <fieldset>
            <legend className="text-[13px] text-fg-2">Decision</legend>
            <div className="mt-2 space-y-1">
              {DECISIONS.map((d) => (
                <label
                  key={d.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-control border px-3 py-2.5 transition-colors duration-fast ease-standard ${
                    decision === d.value ? "border-accent bg-raised" : "border-transparent hover:bg-raised"
                  }`}
                >
                  <input
                    type="radio"
                    name="decision"
                    value={d.value}
                    checked={decision === d.value}
                    onChange={() => setDecision(d.value)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-accent-bright"
                  />
                  <span>
                    <span className="block text-[14px] text-fg">{d.label}</span>
                    <span className="block text-[12px] text-fg-3">{d.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-4 block">
            <span className="text-[13px] text-fg-2">Note</span>
            <textarea
              ref={noteRef}
              rows={3}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-invalid={Boolean(error) && note.trim().length < 3}
              aria-describedby="review-error"
              placeholder="What you checked and why you decided this"
              className="mt-1.5 block w-full resize-y rounded-control border border-line bg-raised px-3 py-2 text-[13px] text-fg placeholder:text-fg-3 transition-[border-color] duration-fast ease-standard hover:border-line-strong"
            />
          </label>
          <p id="review-error" role="alert" className="mt-2 min-h-[20px] text-[13px] text-neg">
            {error}
          </p>

          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={onClose} className={buttonClass("ghost")}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={buttonClass("primary")}>
              {saving ? "Saving" : "Save review"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
