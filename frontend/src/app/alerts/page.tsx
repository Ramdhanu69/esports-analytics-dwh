"use client";

import React, { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { apiFetch, PaginatedResult } from "@/lib/api";

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");
  const [selectedAlert, setSelectedAlert] = useState<any | null>(null);
  const [decision, setDecision] = useState<string>("REVIEWED_NO_CONCLUSION");
  const [note, setNote] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchAlerts = () => {
    setLoading(true);
    const query = statusFilter ? `?status=${statusFilter}` : "";
    apiFetch<{ data: PaginatedResult<any> }>(`/alerts${query}`)
      .then((res) => setAlerts(res.data.items))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAlerts();
  }, [statusFilter]);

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
      fetchAlerts();
    } catch (err: any) {
      alert(`Review submission failed: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Statistical Integrity Alerts</h1>
            <p className="text-sm text-muted">Active trigger-flagged anomalies requiring human reviewer verification</p>
          </div>

          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-muted">Status:</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded border border-hairline bg-surface px-3 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="">All Alerts</option>
              <option value="PENDING">Pending Review</option>
              <option value="REVIEWED">Reviewed</option>
            </select>
          </div>
        </div>

        {/* Disclaimer Alert Banner */}
        <div className="rounded-lg border border-amber-warning/30 bg-amber-warning/10 p-4 text-xs text-amber-warning">
          <strong>Integrity Notice:</strong> Statistical anomaly detections represent mathematical deviations
          (e.g., extreme headshot ratios or anomalous rating spikes). They are decision-support signals and do not
          constitute proof of malicious behavior without authorized human adjudicator review.
        </div>

        {/* Alerts Table */}
        <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-background/50 font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">Alert ID</th>
                <th className="px-4 py-3">Logged Date</th>
                <th className="px-4 py-3">Game</th>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">Signal Type</th>
                <th className="px-4 py-3 text-right">Metric Value</th>
                <th className="px-4 py-3 text-right">Threshold</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted">Loading integrity alerts...</td>
                </tr>
              ) : alerts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted">No alerts found.</td>
                </tr>
              ) : (
                alerts.map((a) => (
                  <tr key={a.anomaly_id} className="hover:bg-surface-hover">
                    <td className="px-4 py-3 font-mono text-muted">#{a.anomaly_id}</td>
                    <td className="px-4 py-3 text-muted">{new Date(a.logged_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 font-medium text-foreground">{a.game_name}</td>
                    <td className="px-4 py-3 font-semibold text-foreground">{a.handle}</td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-coral-alert/10 px-2 py-0.5 text-[10px] font-mono font-bold text-coral-alert border border-coral-alert/30">
                        {a.anomaly_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-foreground tabular-nums">
                      {a.metric_value}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-muted tabular-nums">
                      {a.threshold_value}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                        a.status === "PENDING" ? "bg-amber-warning/10 text-amber-warning" : "bg-teal-accent/10 text-teal-accent"
                      }`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelectedAlert(a)}
                        className="rounded border border-hairline bg-background px-2.5 py-1 text-xs text-muted hover:border-teal-accent hover:text-foreground transition-colors"
                      >
                        {a.status === "PENDING" ? "Triage" : "View"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Review Dialog Modal */}
        {selectedAlert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-lg rounded-lg border border-hairline bg-surface p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-hairline pb-3">
                <h3 className="text-base font-bold text-foreground">
                  Review Alert #{selectedAlert.anomaly_id} — {selectedAlert.handle}
                </h3>
                <button onClick={() => setSelectedAlert(null)} className="text-muted hover:text-foreground">
                  ✕
                </button>
              </div>

              <div className="my-4 space-y-3 text-xs">
                <div className="rounded border border-hairline bg-background p-3">
                  <span className="text-muted block">Detection Trigger:</span>
                  <p className="font-semibold text-foreground mt-0.5">
                    Signal <strong className="text-coral-alert">{selectedAlert.anomaly_type}</strong> flagged with observed value of{" "}
                    <strong className="text-foreground font-mono">{selectedAlert.metric_value}</strong> against baseline threshold of{" "}
                    <span className="font-mono">{selectedAlert.threshold_value}</span>.
                  </p>
                </div>

                {selectedAlert.status === "REVIEWED" ? (
                  <div className="rounded border border-hairline bg-background p-3 space-y-1">
                    <span className="text-muted block">Prior Adjudication:</span>
                    <p className="font-semibold text-teal-accent">Status: REVIEWED</p>
                    <p className="text-muted font-mono">{selectedAlert.reviewer_notes || "No notes recorded."}</p>
                  </div>
                ) : (
                  <form onSubmit={handleReviewSubmit} className="space-y-4 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-muted mb-1">Adjudication Decision:</label>
                      <select
                        value={decision}
                        onChange={(e) => setDecision(e.target.value)}
                        className="w-full rounded border border-hairline bg-background px-3 py-2 text-xs text-foreground focus:border-teal-accent focus:outline-none"
                      >
                        <option value="REVIEWED_NO_CONCLUSION">Reviewed — Inconclusive Statistical Anomaly</option>
                        <option value="CONFIRMED_FLAG">Confirmed — Maintain Flag on Player Record</option>
                        <option value="DISMISSED">Dismissed — Known High-Performance Outlier</option>
                        <option value="ESCALATED">Escalated — Forward to Tournament Referees</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-muted mb-1">Reviewer Note / Evidence:</label>
                      <textarea
                        required
                        minLength={5}
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Detail the technical reasoning and match telemetry evaluated..."
                        className="w-full rounded border border-hairline bg-background p-3 text-xs text-foreground focus:border-teal-accent focus:outline-none"
                      />
                    </div>

                    <div className="flex justify-end space-x-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setSelectedAlert(null)}
                        className="rounded border border-hairline px-3 py-1.5 text-xs text-muted hover:text-foreground"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="rounded bg-teal-accent px-4 py-1.5 text-xs font-semibold text-background hover:bg-teal-hover transition-colors disabled:opacity-50"
                      >
                        {submitting ? "Committing..." : "Commit Adjudication"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
