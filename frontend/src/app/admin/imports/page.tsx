"use client";

import React, { useEffect, useRef, useState } from "react";
import { apiFetch, getCsrfToken, PaginatedResult } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { prefersReducedMotion } from "@/lib/useCountUp";
import { fmtDateTime, fmtInt } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/layout";
import { Tag, Tone, buttonClass } from "@/components/ui/controls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Pagination, table, TableSkeleton } from "@/components/ui/table";
import { useToast } from "@/components/ui/Toast";
import { DownloadIcon, ImportsIcon, RefreshCwIcon, XIcon } from "@/components/icons";

interface ImportJob {
  job_id: string;
  state: string;
  file_name: string;
  file_digest: string;
  submitted_utc: string | null;
  requested_by_username?: string | null;
  total_rows: number | null;
  valid_rows: number | null;
  rejected_rows: number | null;
  error_summary: string | null;
}

interface ImportError {
  error_id: number;
  row_number: number;
  field: string;
  rule: string;
  snippet: string;
}

/** Matches UPLOAD_MAX_BYTES on the API */
const MAX_BYTES = 4 * 1024 * 1024;
const REQUIRED_COLUMNS = ["match_date", "game_key", "map_key", "team_a_key", "team_b_key", "team_a_score", "team_b_score"];
/** Header row plus one example match; the keys exist in the demo dataset */
const TEMPLATE_CSV = `${REQUIRED_COLUMNS.join(",")},duration_min\n2026-01-15,1,1,1,2,13,11,40\n`;

const STATES: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "Uploaded", tone: "neutral" },
  VALIDATING: { label: "Validating", tone: "accent" },
  VALIDATED: { label: "Ready to add", tone: "accent" },
  COMMITTING: { label: "Adding", tone: "accent" },
  COMMITTED: { label: "Added", tone: "signal" },
  FAILED: { label: "Failed", tone: "neg" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

const STEPS = [
  { title: "Upload a CSV", hint: "One row per match, up to 4 MB" },
  { title: "Validate", hint: "Every row is checked against known teams, maps and dates" },
  { title: "Add matches", hint: "Valid rows become matches, then leaderboards and charts refresh" },
];

function StateTag({ state }: { state: string }) {
  const s = STATES[state] ?? { label: state.toLowerCase(), tone: "neutral" as Tone };
  return <Tag tone={s.tone}>{s.label}</Tag>;
}

const fmtSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export default function AdminImportsPage() {
  const { toast, showToast } = useToast();
  const [page, setPage] = useState(1);
  const jobs = useApi<PaginatedResult<ImportJob>>(`/admin/import-jobs?page=${page}&page_size=20`);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);

  const detailsRef = useRef<HTMLElement>(null);
  const openDetails = (id: string) => {
    setSelectedId(id);
    requestAnimationFrame(() => {
      detailsRef.current?.focus({ preventScroll: true });
      detailsRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    });
  };

  const validate = async (job: ImportJob) => {
    setActing(job.job_id);
    try {
      const res = await apiFetch<{ data: { state: string; total_rows: number; valid_rows: number; error_summary: string | null } }>(
        `/admin/import-jobs/${job.job_id}/validate`,
        { method: "POST" },
      );
      const r = res.data;
      if (r.state === "VALIDATED") {
        showToast(`${fmtInt(r.valid_rows)} of ${fmtInt(r.total_rows)} rows in ${job.file_name} are ready to add`);
      } else {
        showToast(`${job.file_name} failed validation${r.error_summary ? `: ${r.error_summary}` : ""}`, "error");
      }
      jobs.retry();
      openDetails(job.job_id);
    } catch (err) {
      showToast(`Couldn't validate ${job.file_name}: ${err instanceof Error ? err.message : "try again"}`, "error");
    } finally {
      setActing(null);
    }
  };

  const commit = async (job: ImportJob) => {
    const rows = fmtInt(job.valid_rows);
    if (!confirm(`Add ${rows} matches from ${job.file_name}? Leaderboards and charts refresh afterwards. There is no undo.`)) return;
    setActing(job.job_id);
    try {
      const res = await apiFetch<{ data: { rows_committed: number } }>(`/admin/import-jobs/${job.job_id}/commit`, { method: "POST" });
      showToast(`Added ${fmtInt(res.data.rows_committed)} matches from ${job.file_name}`);
      jobs.retry();
      openDetails(job.job_id);
    } catch (err) {
      showToast(`Couldn't add ${job.file_name}: ${err instanceof Error ? err.message : "try again"}`, "error");
    } finally {
      setActing(null);
    }
  };

  const nextStep = (job: ImportJob, variant: "primary" | "secondary" = "secondary") => {
    const busy = acting === job.job_id;
    if (job.state === "PENDING")
      return (
        <button type="button" disabled={busy} onClick={() => validate(job)} className={buttonClass(variant, "sm")}>
          {busy ? "Validating" : "Validate"}
        </button>
      );
    if (job.state === "VALIDATED")
      return (
        <button type="button" disabled={busy} onClick={() => commit(job)} className={buttonClass(variant, "sm")}>
          {busy ? "Adding" : "Add matches"}
        </button>
      );
    return null;
  };

  const total = jobs.data?.total;

  return (
    <>
      {toast}
      <div className="route-enter space-y-6">
        <PageHeader
          title="Data imports"
          description={
            total === undefined
              ? "Add match results from a CSV file"
              : `${fmtInt(total)} ${total === 1 ? "file" : "files"} uploaded`
          }
          actions={
            <button type="button" onClick={jobs.retry} disabled={jobs.loading} className={buttonClass("secondary")}>
              <RefreshCwIcon size={14} />
              Refresh
            </button>
          }
        />

        <UploadPanel
          onUploaded={(job) => {
            showToast(`Uploaded ${job.file_name}. Validate it next`);
            setPage(1);
            jobs.retry();
            openDetails(job.job_id);
          }}
        />

        <Panel title="Uploaded files" bodyClassName="p-0">
          {jobs.error && !jobs.data ? (
            <ErrorState what="uploaded files" message={jobs.error} onRetry={jobs.retry} className="px-5" />
          ) : jobs.initialLoading ? (
            <TableSkeleton rows={4} cols={6} />
          ) : !jobs.data?.items.length ? (
            <EmptyState title="No files uploaded yet" className="px-5">
              Upload a CSV above to add match results.
            </EmptyState>
          ) : (
            <>
              <div className={`${table.wrap} transition-opacity duration-base ease-standard ${jobs.busy ? "opacity-50" : ""}`}>
                <table className={table.table}>
                  <thead>
                    <tr className={table.headRow}>
                      <th className={table.th}>File</th>
                      <th className={table.th}>Uploaded</th>
                      <th className={table.th}>By</th>
                      <th className={table.thNum}>Rows</th>
                      <th className={table.thNum}>Rejected</th>
                      <th className={table.th}>Status</th>
                      <th className={table.th}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.data.items.map((j) => (
                      <tr key={j.job_id} className={`${table.row} ${selectedId === j.job_id ? "bg-raised" : ""}`}>
                        <td className={`${table.tdMain} max-w-[280px] truncate`} title={j.file_name}>
                          {j.file_name}
                        </td>
                        <td className={table.td}>{fmtDateTime(j.submitted_utc)}</td>
                        <td className={table.td}>{j.requested_by_username ?? "—"}</td>
                        <td className={table.tdNum}>{j.total_rows === null ? "—" : fmtInt(j.total_rows)}</td>
                        <td className={`${table.num} ${j.rejected_rows ? "text-neg" : "text-fg-3"}`}>
                          {j.rejected_rows === null ? "—" : fmtInt(j.rejected_rows)}
                        </td>
                        <td className={table.td}>
                          <StateTag state={j.state} />
                        </td>
                        <td className={`${table.td} text-right`}>
                          <div className="inline-flex items-center gap-2">
                            {nextStep(j)}
                            <button
                              type="button"
                              onClick={() => openDetails(j.job_id)}
                              aria-pressed={selectedId === j.job_id}
                              className={buttonClass("ghost", "sm")}
                            >
                              Details
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={jobs.data.page}
                totalPages={jobs.data.total_pages}
                total={jobs.data.total}
                noun="files"
                onChange={setPage}
              />
            </>
          )}
        </Panel>

        {selectedId && (
          <JobDetails
            key={selectedId}
            ref={detailsRef}
            jobId={selectedId}
            version={jobs.data}
            onClose={() => setSelectedId(null)}
            nextStep={nextStep}
          />
        )}
      </div>
    </>
  );
}

/** File picker and the three steps an import goes through */
function UploadPanel({ onUploaded }: { onUploaded: (job: ImportJob) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (f: File | null) => {
    setError(null);
    if (f && !f.name.toLowerCase().endsWith(".csv")) {
      setError(`${f.name} is not a CSV file`);
      f = null;
    } else if (f && f.size > MAX_BYTES) {
      setError(`${f.name} is ${fmtSize(f.size)}. The limit is 4 MB, so split it into smaller files`);
      f = null;
    }
    setFile(f);
    if (!f && inputRef.current) inputRef.current.value = "";
  };

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch("/api/v1/admin/import-jobs", {
        method: "POST",
        headers: { "X-CSRF-Token": getCsrfToken() },
        credentials: "include",
        body: form,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) throw new Error(json?.error?.message || `The server answered with HTTP ${res.status}`);
      pick(null);
      onUploaded(json.data as ImportJob);
    } catch (err) {
      setError(`Couldn't upload ${file.name}: ${err instanceof Error ? err.message : "try again"}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Panel
      title="Upload match results"
      actions={
        <a
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE_CSV)}`}
          download="match_import_template.csv"
          className={buttonClass("secondary")}
        >
          <DownloadIcon size={14} />
          Download CSV template
        </a>
      }
    >
      <ol className="grid gap-4 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong font-num text-[12px] text-fg-2">
              {i + 1}
            </span>
            <span>
              <span className="block text-[14px] text-fg">{s.title}</span>
              <span className="block text-[13px] text-fg-3">{s.hint}</span>
            </span>
          </li>
        ))}
      </ol>

      <form onSubmit={upload} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex h-10 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-control border border-dashed border-line-strong bg-raised px-3 text-[13px] transition-colors duration-fast ease-standard hover:border-accent-bright focus-within:border-accent-bright">
          <ImportsIcon size={16} className="shrink-0 text-fg-3" />
          <span className={`min-w-0 flex-1 truncate ${file ? "text-fg" : "text-fg-3"}`}>{file ? file.name : "Choose a CSV file"}</span>
          {file && <span className="shrink-0 font-num tabular-nums text-fg-3">{fmtSize(file.size)}</span>}
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
            aria-describedby="upload-help upload-error"
            className="sr-only"
          />
        </label>
        <button type="submit" disabled={!file || uploading} className={buttonClass("primary", "md", "!h-10 !px-4")}>
          {uploading ? "Uploading" : "Upload"}
        </button>
      </form>

      <p id="upload-help" className="mt-3 max-w-[80ch] text-[13px] leading-5 text-fg-3">
        Columns: <span className="text-fg-2">{REQUIRED_COLUMNS.join(", ")}</span>. A{" "}
        <span className="text-fg-2">duration_min</span> column is optional and defaults to 40 minutes. The same file can only be
        added once. Replace the example row in the template with your own matches.
      </p>
      <p id="upload-error" role="alert" className={`text-[13px] text-neg ${error ? "mt-2" : ""}`}>
        {error}
      </p>
    </Panel>
  );
}

/** Totals, the valid/rejected split and the rows that failed, for one upload */
const JobDetails = React.forwardRef<
  HTMLElement,
  {
    jobId: string;
    /** The job list; when it reloads after an action, the details reload too */
    version: unknown;
    onClose: () => void;
    nextStep: (job: ImportJob, variant?: "primary" | "secondary") => React.ReactNode;
  }
>(function JobDetails({ jobId, version, onClose, nextStep }, ref) {
  const job = useApi<ImportJob>(`/admin/import-jobs/${jobId}`);
  const errors = useApi<ImportError[]>(`/admin/import-jobs/${jobId}/errors`);
  const { retry: retryJob } = job;
  const { retry: retryErrors } = errors;

  // Only a new job list should trigger a reload, not the retry functions changing identity
  const seen = useRef(version);
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    retryJob();
    retryErrors();
  }, [version, retryJob, retryErrors]);

  const j = job.data;
  const valid = j?.valid_rows ?? 0;
  const rejected = j?.rejected_rows ?? 0;
  const counted = j?.total_rows !== null && j?.total_rows !== undefined;

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby="import-details-title"
      className="animate-fade-in scroll-mt-20 rounded-card border border-line bg-panel outline-none"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <h2 id="import-details-title" className="truncate text-[16px] font-medium text-fg">
            {j ? j.file_name : <Skeleton className="h-5 w-48" />}
          </h2>
          {j && (
            <p className="mt-0.5 text-[13px] text-fg-2">
              Uploaded {fmtDateTime(j.submitted_utc)}
              {j.requested_by_username ? ` by ${j.requested_by_username}` : ""}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {j && nextStep(j, "primary")}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close file details"
            className="inline-flex h-8 w-8 items-center justify-center rounded-control text-fg-2 transition-colors duration-fast ease-standard hover:bg-hover hover:text-fg"
          >
            <XIcon size={16} />
          </button>
        </div>
      </header>

      <div className="p-5">
        {job.error && !j ? (
          <ErrorState what="this file" message={job.error} onRetry={job.retry} />
        ) : !j ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              <div>
                <dt className="text-[12px] text-fg-3">Status</dt>
                <dd className="mt-1">
                  <StateTag state={j.state} />
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-fg-3">Rows</dt>
                <dd className="mt-0.5 font-num text-[20px] tabular-nums text-fg">{counted ? fmtInt(j.total_rows) : "—"}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-fg-3">Valid</dt>
                <dd className="mt-0.5 font-num text-[20px] tabular-nums text-fg">{counted ? fmtInt(valid) : "—"}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-fg-3">Rejected</dt>
                <dd className={`mt-0.5 font-num text-[20px] tabular-nums ${rejected ? "text-neg" : "text-fg"}`}>
                  {counted ? fmtInt(rejected) : "—"}
                </dd>
              </div>
            </dl>

            {counted && valid + rejected > 0 && (
              <div
                key={`${j.job_id}-${j.state}`}
                role="img"
                aria-label={`${fmtInt(valid)} valid rows, ${fmtInt(rejected)} rejected`}
                className="mt-5 flex h-2 gap-0.5"
              >
                {valid > 0 && <span className="meter-fill basis-0 rounded-full bg-accent-bright" style={{ flexGrow: valid }} />}
                {rejected > 0 && (
                  <span className="meter-fill min-w-[4px] basis-0 rounded-full bg-neg" style={{ flexGrow: rejected }} />
                )}
              </div>
            )}

            {j.error_summary && <p className="mt-4 text-[13px] text-fg-2">{j.error_summary}</p>}
            {j.state === "PENDING" && (
              <p className="mt-4 text-[13px] text-fg-2">Not validated yet. Validate the file to count its rows.</p>
            )}

            <p className="mt-4 text-[12px] text-fg-3">
              Fingerprint <span className="break-all font-num tabular-nums text-fg-2">{j.file_digest}</span>
            </p>
          </>
        )}
      </div>

      {errors.data && errors.data.length > 0 && (
        <div className="border-t border-line">
          <h3 className="px-5 pt-4 text-[14px] font-medium text-fg">
            Rejected rows
            {errors.data.length >= 100 && <span className="ml-2 font-normal text-fg-3">first 100 shown</span>}
          </h3>
          <div className={`${table.wrap} mt-2 max-h-80 overflow-y-auto`}>
            <table className={table.table}>
              <thead>
                <tr className={table.headRow}>
                  <th className={table.thNum}>Row</th>
                  <th className={table.th}>Column</th>
                  <th className={table.th}>Problem</th>
                </tr>
              </thead>
              <tbody>
                {errors.data.map((e) => (
                  <tr key={e.error_id} className={table.row}>
                    <td className={`${table.tdNum} w-20`}>{fmtInt(e.row_number)}</td>
                    <td className={table.tdMain}>{e.field}</td>
                    <td className={`${table.td} whitespace-normal`} title={e.rule}>
                      {e.snippet}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
});
