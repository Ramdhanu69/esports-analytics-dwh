"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/AppLayout";
import { apiFetch, PaginatedResult } from "@/lib/api";
import { AlertTriangleIcon, CheckCircleIcon, ShieldIcon } from "@/components/icons";

export default function IntegrityAlertsPage() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");
  const [selectedAlert, setSelectedAlert] = useState<any | null>(null);
  const [decision, setDecision] = useState<string>("REVIEWED_NO_CONCLUSION");
  const [note, setNote] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchAlerts = () => {
    setLoading(true);
    const query = `?page=${page}${statusFilter ? `&status=${statusFilter}` : ""}`;
    apiFetch<{ data: PaginatedResult<any> }>(`/alerts${query}`)
      .then((res) => {
        setAlerts(res.data.items || []);
        setTotalPages(Math.max(1, res.data.total_pages));
        setPage((current) => Math.min(current, Math.max(1, res.data.total_pages)));
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAlerts();
  }, [statusFilter, page]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlert) return;
    setSubmitting(true);

    try {
      await apiFetch(`/alerts/${selectedAlert.anomaly_id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, note }),
      });
      setSelectedAlert(null);
      setNote("");
      setToastMessage(`Anomaly #${selectedAlert.anomaly_id} reviewed successfully.`);
      setTimeout(() => setToastMessage(null), 3000);
      fetchAlerts();
    } catch (err: any) {
      alert(`Review submission failed: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center space-x-2 rounded border border-teal-accent/40 bg-surfaceElevated px-4 py-2.5 text-xs font-semibold text-teal-accent shadow-2xl animate-fade-in">
          <CheckCircleIcon className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Statistical Integrity Investigation</h1>
            <p className="text-sm text-muted">
              Trigger-identified anomalies and mathematical outliers awaiting human adjudicator review
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Status:</label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded border border-hairline bg-surface px-3 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="">All Alerts</option>
              <option value="PENDING">Pending Review</option>
              <option value="REVIEWED">Reviewed</option>
            </select>
          </div>
        </div>

        {/* Disclaimer Banner */}
        <div className="rounded-lg border border-amber-warning/30 bg-amber-warning/10 p-4 text-xs text-amber-warning flex items-start space-x-3">
          <ShieldIcon className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <div>
            <strong>Statistical Anomaly Protocol:</strong> Signals shown are derived strictly from database statistical triggers
            (e.g., extreme headshot clusters or statistical rating spikes). They represent anomalies requiring human context,
            not conclusive proof of illicit software or match-fixing.
          </div>
        </div>

        {/* Alerts Table */}
        <div className="rounded-lg border border-hairline bg-surface p-5 space-y-4">
          <div className="overflow-x-auto rounded border border-hairline">
            <table className="w-full text-left text-xs">
              <thead className="bg-surfaceElevated border-b border-hairline text-muted font-medium">
                <tr>
                  <th className="py-2.5 px-3">Alert ID</th>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Player</th>
                  <th className="py-2.5 px-3">Signal Type</th>
                  <th className="py-2.5 px-3 text-right">Headshot Ratio</th>
                  <th className="py-2.5 px-3 text-right">Match Rating</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Adjudication</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-muted">
                      Loading integrity alerts...
                    </td>
                  </tr>
                ) : alerts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-muted">
                      No alerts match the selected status filter.
                    </td>
                  </tr>
                ) : (
                  alerts.map((a) => (
                    <tr key={a.anomaly_id} className="hover:bg-surfaceElevated/60 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-teal-accent">
                        #A-{String(a.anomaly_id).padStart(4, "0")}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-muted">
                        {a.logged_at ? new Date(a.logged_at).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-foreground">
                        {a.handle}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="rounded bg-surfaceElevated border border-hairline px-2 py-0.5 text-[10px] text-foreground">
                          {a.anomaly_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-coral-alert">
                        {a.metric_value}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted">
                        {a.match_rating}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            a.status === "PENDING"
                              ? "bg-amber-warning/20 text-amber-warning border border-amber-warning/30"
                              : "bg-emerald-success/20 text-emerald-success border border-emerald-success/30"
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {a.status === "PENDING" ? (
                          <button
                            onClick={() => {
                              setSelectedAlert(a);
                              setDecision("REVIEWED_NO_CONCLUSION");
                              setNote("");
                            }}
                            className="rounded bg-teal-accent px-2.5 py-1 text-[11px] font-bold text-canvas hover:bg-teal-accent/90 transition-colors"
                          >
                            Review →
                          </button>
                        ) : (
                          <span className="text-[10px] text-muted">
                            {a.reviewer_notes || "Resolved"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-xs text-muted">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded border border-hairline px-3 py-1.5 hover:text-foreground disabled:opacity-40">
              Previous
            </button>
            <span className="font-mono">Page {page} of {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="rounded border border-hairline px-3 py-1.5 hover:text-foreground disabled:opacity-40">
              Next
            </button>
          </div>
        </div>

        {/* Review Modal Dialog */}
        {selectedAlert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg rounded-lg border border-hairline bg-surface p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-hairline pb-3">
                <h3 className="text-base font-bold text-foreground">
                  Adjudicate Anomaly #{selectedAlert.anomaly_id}
                </h3>
                <button
                  onClick={() => setSelectedAlert(null)}
                  className="text-muted hover:text-foreground text-sm font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted">Player:</span>
                  <span className="font-semibold text-foreground">{selectedAlert.handle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Signal Type:</span>
                  <span className="font-mono text-teal-accent">{selectedAlert.anomaly_type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Headshot Ratio / Match Rating:</span>
                  <span className="font-mono font-bold text-coral-alert">
                    {selectedAlert.metric_value} / {selectedAlert.match_rating}
                  </span>
                </div>
              </div>

              <form onSubmit={handleReviewSubmit} className="space-y-4 pt-2">
                <div>
                  <label className="text-xs font-semibold text-muted block mb-1.5">
                    Adjudication Decision:
                  </label>
                  <select
                    value={decision}
                    onChange={(e) => setDecision(e.target.value)}
                    className="w-full rounded border border-hairline bg-surfaceElevated px-3 py-2 text-xs text-foreground focus:border-teal-accent focus:outline-none"
                  >
                    <option value="REVIEWED_NO_CONCLUSION">Reviewed — Inconclusive (Clear for now)</option>
                    <option value="REVIEWED_BENIGN">Reviewed — Benign Outlier (Skill / Hardware)</option>
                    <option value="ESCALATED">Escalated — Forward to Anti-Cheat Committee</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted block mb-1.5">
                    Reviewer Notes / Evidence Rationale:
                  </label>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Provide justification and context for this determination..."
                    required
                    className="w-full rounded border border-hairline bg-background p-2.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end space-x-3 pt-3 border-t border-hairline">
                  <button
                    type="button"
                    onClick={() => setSelectedAlert(null)}
                    className="rounded border border-hairline px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded bg-teal-accent px-4 py-1.5 text-xs font-bold text-canvas hover:bg-teal-accent/90 transition-colors disabled:opacity-50"
                  >
                    {submitting ? "Submitting..." : "Save Determination"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
