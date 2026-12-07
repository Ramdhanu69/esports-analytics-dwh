"use client";

import React, { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { apiFetch, getCsrfToken } from "@/lib/api";

export default function AdminImportsPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [selectedJob, setSelectedJob] = useState<any | null>(null);
  const [jobErrors, setJobErrors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchJobs = () => {
    setLoading(true);
    apiFetch<{ data: any }>("/admin/import-jobs?page=1&page_size=20")
      .then((res) => setJobs(res.data.items))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const csrf = getCsrfToken();
      const res = await fetch("/api/v1/admin/import-jobs", {
        method: "POST",
        headers: {
          "X-CSRF-Token": csrf,
        },
        credentials: "include",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || "Upload failed");
      setFile(null);
      fetchJobs();
    } catch (err: any) {
      alert(`Upload error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleValidate = async (id: string) => {
    try {
      await apiFetch(`/admin/import-jobs/${id}/validate`, { method: "POST" });
      fetchJobs();
      inspectJob(id);
    } catch (err: any) {
      alert(`Validation failed: ${err.message}`);
    }
  };

  const handleCommit = async (id: string) => {
    if (!confirm("Are you sure you want to commit this validated dataset to the analytics warehouse? This will atomically refresh all materialized views.")) return;
    try {
      await apiFetch(`/admin/import-jobs/${id}/commit`, { method: "POST" });
      fetchJobs();
      inspectJob(id);
    } catch (err: any) {
      alert(`Commit failed: ${err.message}`);
    }
  };

  const inspectJob = (id: string) => {
    Promise.all([
      apiFetch<{ data: any }>(`/admin/import-jobs/${id}`),
      apiFetch<{ data: any[] }>(`/admin/import-jobs/${id}/errors`),
    ]).then(([jobRes, errsRes]) => {
      setSelectedJob(jobRes.data);
      setJobErrors(errsRes.data);
    });
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Customer Data Ingestion Pipeline</h1>
          <p className="text-sm text-muted">
            4-Stage Atomic Lifecycle: Upload CSV → Dry-Run Validation → Idempotent Commit & MV Refresh
          </p>
        </div>

        {/* Upload Card */}
        <div className="rounded-lg border border-hairline bg-surface p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4">Stage 1: Submit Match Telemetry CSV</h2>
          <form onSubmit={handleUpload} className="flex flex-col sm:flex-row items-center gap-4">
            <input
              type="file"
              accept=".csv"
              required
              onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
              className="block w-full text-xs text-muted file:mr-4 file:rounded file:border-0 file:bg-teal-accent file:px-4 file:py-2 file:text-xs file:font-semibold file:text-background hover:file:bg-teal-hover cursor-pointer"
            />
            <button
              type="submit"
              disabled={uploading || !file}
              className="w-full sm:w-auto rounded bg-teal-accent px-4 py-2 text-xs font-semibold text-background hover:bg-teal-hover disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {uploading ? "Uploading & Digesting..." : "Upload Dataset"}
            </button>
          </form>
          <span className="text-[11px] text-muted block mt-2">
            Maximum file size: 25MB • Strict schema validation • Automatic SHA-256 provenance tracking
          </span>
        </div>

        {/* Import Jobs Table */}
        <div className="rounded-lg border border-hairline bg-surface p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">Ingestion Jobs Ledger</h2>
            <button onClick={fetchJobs} className="text-xs text-teal-accent hover:underline">
              Refresh Jobs ↻
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline bg-background/50 font-semibold uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">Job ID</th>
                  <th className="px-4 py-3">File Name</th>
                  <th className="px-4 py-3">SHA-256 Digest</th>
                  <th className="px-4 py-3 text-center">State</th>
                  <th className="px-4 py-3 text-right">Valid Rows</th>
                  <th className="px-4 py-3 text-right">Rejects</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {jobs.map((j) => (
                  <tr key={j.job_id} className="hover:bg-surface-hover">
                    <td className="px-4 py-3 font-mono text-muted">{j.job_id.slice(0, 8)}...</td>
                    <td className="px-4 py-3 font-medium text-foreground">{j.file_name}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted">{j.file_digest.slice(0, 12)}...</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                        j.state === "COMMITTED"
                          ? "bg-teal-accent/10 text-teal-accent"
                          : j.state === "VALIDATED"
                          ? "bg-amber-warning/10 text-amber-warning"
                          : j.state === "FAILED"
                          ? "bg-coral-alert/10 text-coral-alert"
                          : "bg-surface-hover text-muted"
                      }`}>
                        {j.state}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-foreground">{j.valid_rows}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-coral-alert">{j.rejected_rows}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => inspectJob(j.job_id)}
                        className="rounded border border-hairline px-2 py-1 text-[11px] text-muted hover:text-foreground"
                      >
                        Inspect
                      </button>
                      {j.state === "PENDING" && (
                        <button
                          onClick={() => handleValidate(j.job_id)}
                          className="rounded bg-amber-warning/20 border border-amber-warning/40 px-2 py-1 text-[11px] font-semibold text-amber-warning hover:bg-amber-warning/30"
                        >
                          Validate
                        </button>
                      )}
                      {j.state === "VALIDATED" && (
                        <button
                          onClick={() => handleCommit(j.job_id)}
                          className="rounded bg-teal-accent px-2 py-1 text-[11px] font-semibold text-background hover:bg-teal-hover"
                        >
                          Commit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Job Inspection Drawer */}
        {selectedJob && (
          <div className="rounded-lg border border-hairline bg-surface p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div>
                <h3 className="text-base font-bold text-foreground">Job Details: {selectedJob.file_name}</h3>
                <span className="font-mono text-xs text-muted">ID: {selectedJob.job_id}</span>
              </div>
              <button onClick={() => setSelectedJob(null)} className="text-muted hover:text-foreground">
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="rounded border border-hairline bg-background p-3">
                <span className="text-muted block">Status</span>
                <span className="font-bold text-teal-accent">{selectedJob.state}</span>
              </div>
              <div className="rounded border border-hairline bg-background p-3">
                <span className="text-muted block">Total Processed</span>
                <span className="font-mono font-bold text-foreground">{selectedJob.total_rows} rows</span>
              </div>
              <div className="rounded border border-hairline bg-background p-3">
                <span className="text-muted block">Valid Records</span>
                <span className="font-mono font-bold text-teal-accent">{selectedJob.valid_rows} rows</span>
              </div>
              <div className="rounded border border-hairline bg-background p-3">
                <span className="text-muted block">Rejections</span>
                <span className="font-mono font-bold text-coral-alert">{selectedJob.rejected_rows} rows</span>
              </div>
            </div>

            {selectedJob.error_summary && (
              <div className="rounded border border-hairline bg-background p-3 text-xs">
                <span className="text-muted block mb-1">Execution Summary:</span>
                <p className="font-mono text-foreground">{selectedJob.error_summary}</p>
              </div>
            )}

            {/* Rejects List */}
            {jobErrors.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-coral-alert">
                  Validation Errors & Rejection Snippets ({jobErrors.length})
                </h4>
                <div className="max-h-48 overflow-y-auto rounded border border-coral-alert/30 bg-background divide-y divide-hairline text-xs font-mono">
                  {jobErrors.map((err) => (
                    <div key={err.error_id} className="p-2.5 flex items-start justify-between">
                      <div>
                        <span className="text-coral-alert font-bold">Row {err.row_number}: </span>
                        <span className="text-muted">Rule: {err.rule} ({err.field})</span>
                        <p className="text-[11px] text-foreground mt-0.5">{err.snippet}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
