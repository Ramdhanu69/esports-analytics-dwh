"use client";

import React, { useState } from "react";
import { apiFetch, PaginatedResult } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { fmtDate, fmtDateTime, fmtInt } from "@/lib/format";
import { useSession } from "@/components/AppLayout";
import { PageHeader, Panel } from "@/components/ui/layout";
import { Select, Tag, TextInput, Tone, buttonClass } from "@/components/ui/controls";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pagination, table, TableSkeleton } from "@/components/ui/table";
import { StatCard } from "@/components/ui/StatCard";
import { useToast } from "@/components/ui/Toast";
import { RefreshCwIcon } from "@/components/icons";

interface UserRow {
  user_id: string;
  username: string;
  email: string | null;
  role: string;
  is_active: boolean;
  password_changed_at: string | null;
  created_at: string | null;
}

interface Health {
  status: string;
  database_size: string;
  total_matches: number;
  total_performances: number;
  match_partitions: number;
  active_sessions: number;
}

interface ViewStatus {
  view_name: string;
  row_count: number;
  last_refresh: string | null;
  last_status: string;
}

const ROLES = [
  { value: "viewer", label: "Viewer", hint: "Reads analytics" },
  { value: "analyst", label: "Analyst", hint: "Viewer, plus exports" },
  { value: "reviewer", label: "Reviewer", hint: "Analyst, plus integrity reviews" },
  { value: "admin", label: "Admin", hint: "Everything, including imports and users" },
];
const roleLabel = (role: string) => ROLES.find((r) => r.value === role)?.label ?? role;

/** What each summary table feeds, in the words of the pages that use it */
const VIEWS: Record<string, string> = {
  mv_leaderboard: "Leaderboard",
  mv_team_map_winrate: "Team win rates by map",
  mv_monthly_player_stats: "Monthly player stats",
  mv_tournament_summary: "Tournament summaries",
};

const VIEW_STATUS: Record<string, { label: string; tone: Tone }> = {
  SUCCESS: { label: "Up to date", tone: "signal" },
  RUNNING: { label: "Refreshing", tone: "accent" },
  FAILED: { label: "Failed", tone: "neg" },
  NEVER_RUN: { label: "Never refreshed", tone: "neutral" },
};

export default function AdminSettingsPage() {
  const { toast, showToast } = useToast();
  const session = useSession();
  const [page, setPage] = useState(1);

  const health = useApi<Health>("/admin/health/details");
  const views = useApi<ViewStatus[]>("/admin/views/status");
  const users = useApi<PaginatedResult<UserRow>>(`/admin/users?page=${page}&page_size=20`);

  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);

  const refreshViews = async () => {
    setRefreshing(true);
    setRefreshError(null);
    try {
      await apiFetch("/admin/views/refresh", { method: "POST" });
      showToast("Summary tables refreshed");
      views.retry();
    } catch (err) {
      setRefreshError(`Refresh failed: ${err instanceof Error ? err.message : "try again"}`);
    } finally {
      setRefreshing(false);
    }
  };

  const toggleActive = async (u: UserRow) => {
    setActing(u.user_id);
    try {
      await apiFetch(`/admin/users/${u.user_id}`, { method: "PATCH", body: JSON.stringify({ is_active: !u.is_active }) });
      showToast(u.is_active ? `Deactivated ${u.username} and signed them out` : `Activated ${u.username}`);
      users.retry();
    } catch (err) {
      showToast(`Couldn't update ${u.username}: ${err instanceof Error ? err.message : "try again"}`, "error");
    } finally {
      setActing(null);
    }
  };

  const resetPassword = async (u: UserRow) => {
    if (!confirm(`Reset the password for ${u.username}? They are signed out everywhere and need the temporary password to sign in again.`))
      return;
    setActing(u.user_id);
    try {
      const res = await apiFetch<{ data: { temporary_password: string } }>(`/admin/users/${u.user_id}/reset-credential`, {
        method: "POST",
      });
      prompt(`Temporary password for ${u.username}. Copy it now, it is not shown again:`, res.data.temporary_password);
      showToast(`Password reset for ${u.username}`);
      users.retry();
    } catch (err) {
      showToast(`Couldn't reset the password for ${u.username}: ${err instanceof Error ? err.message : "try again"}`, "error");
    } finally {
      setActing(null);
    }
  };

  const h = health.data;

  return (
    <>
      {toast}
      <div className="route-enter space-y-6">
        <PageHeader
          title="Administration"
          description={users.data ? `${fmtInt(users.data.total)} user accounts` : "User accounts and data health"}
        />

        {health.error && !h ? (
          <Panel>
            <ErrorState what="database health" message={health.error} onRetry={health.retry} className="py-0" />
          </Panel>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Database size" display={h?.database_size} caption={h ? `Status ${h.status.toLowerCase()}` : undefined} loading={health.initialLoading} />
            <StatCard
              label="Matches stored"
              value={h?.total_matches}
              caption={h ? `${fmtInt(h.total_performances)} player performances` : undefined}
              loading={health.initialLoading}
            />
            <StatCard label="Monthly partitions" value={h?.match_partitions} caption="Of the match table" loading={health.initialLoading} />
            <StatCard label="Signed-in sessions" value={h?.active_sessions} caption="Not expired or revoked" loading={health.initialLoading} />
          </div>
        )}

        <Panel
          title="Summary tables"
          description="Precomputed tables behind the leaderboards and charts. Adding matches refreshes them too."
          actions={
            <button type="button" onClick={refreshViews} disabled={refreshing} className={buttonClass("secondary")}>
              <RefreshCwIcon size={14} />
              {refreshing ? "Refreshing" : "Refresh now"}
            </button>
          }
          bodyClassName="p-0 pt-3"
        >
          {refreshError && (
            <p role="alert" className="px-5 pb-3 text-[13px] text-neg">
              {refreshError}
            </p>
          )}
          {views.error && !views.data ? (
            <ErrorState what="summary tables" message={views.error} onRetry={views.retry} className="px-5" />
          ) : views.initialLoading ? (
            <TableSkeleton rows={4} cols={4} />
          ) : (
            <div className={`${table.wrap} transition-opacity duration-base ease-standard ${views.busy ? "opacity-50" : ""}`}>
              <table className={table.table}>
                <thead>
                  <tr className={table.headRow}>
                    <th className={table.th}>Table</th>
                    <th className={table.thNum}>Rows</th>
                    <th className={table.th}>Last refreshed</th>
                    <th className={table.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {views.data?.map((v) => {
                    const s = VIEW_STATUS[v.last_status] ?? { label: v.last_status.toLowerCase(), tone: "neutral" as Tone };
                    return (
                      <tr key={v.view_name} className={table.row}>
                        <td className={table.tdMain}>
                          {VIEWS[v.view_name] ?? v.view_name}
                          <span className="ml-2 text-[12px] text-fg-3">{v.view_name}</span>
                        </td>
                        <td className={table.tdNum}>{fmtInt(v.row_count)}</td>
                        <td className={table.td}>{v.last_refresh ? fmtDateTime(v.last_refresh) : "Never"}</td>
                        <td className={table.td}>
                          <Tag tone={s.tone}>{s.label}</Tag>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <CreateUserPanel
            onCreated={(username, role) => {
              showToast(`Created ${username} as ${roleLabel(role).toLowerCase()}`);
              setPage(1);
              users.retry();
            }}
          />

          <Panel title="Users" className="lg:col-span-2" bodyClassName="p-0 pt-3">
            {users.error && !users.data ? (
              <ErrorState what="users" message={users.error} onRetry={users.retry} className="px-5" />
            ) : users.initialLoading ? (
              <TableSkeleton rows={5} cols={5} />
            ) : !users.data?.items.length ? (
              <EmptyState title="No users yet" className="px-5" />
            ) : (
              <>
                <div className={`${table.wrap} transition-opacity duration-base ease-standard ${users.busy ? "opacity-50" : ""}`}>
                  <table className={table.table}>
                    <thead>
                      <tr className={table.headRow}>
                        <th className={table.th}>User</th>
                        <th className={table.th}>Role</th>
                        <th className={table.th}>Status</th>
                        <th className={table.th}>Password set</th>
                        <th className={table.th}>
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.data.items.map((u) => {
                        const isSelf = session?.user_id === u.user_id;
                        const busy = acting === u.user_id;
                        return (
                          <tr key={u.user_id} className={table.row}>
                            <td className={`${table.tdMain} py-2`}>
                              <span className="block">
                                {u.username}
                                {isSelf && <span className="ml-2 text-[12px] text-fg-3">you</span>}
                              </span>
                              {u.email && <span className="block text-[12px] text-fg-3">{u.email}</span>}
                            </td>
                            <td className={table.td}>{roleLabel(u.role)}</td>
                            <td className={table.td}>
                              <Tag tone={u.is_active ? "accent" : "neutral"}>{u.is_active ? "Active" : "Deactivated"}</Tag>
                            </td>
                            <td className={table.td}>{fmtDate(u.password_changed_at ?? u.created_at)}</td>
                            <td className={`${table.td} text-right`}>
                              <div className="inline-flex gap-1">
                                {!isSelf && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => toggleActive(u)}
                                    className={buttonClass("ghost", "sm")}
                                  >
                                    {u.is_active ? "Deactivate" : "Activate"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => resetPassword(u)}
                                  className={buttonClass("ghost", "sm")}
                                >
                                  Reset password
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={users.data.page}
                  totalPages={users.data.total_pages}
                  total={users.data.total}
                  noun="users"
                  onChange={setPage}
                />
              </>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function CreateUserPanel({ onCreated }: { onCreated: (username: string, role: string) => void }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("analyst");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = username.trim();
    if (name.length < 3) return setError("Usernames need at least 3 characters");
    if (password.length < 8) return setError("The password needs at least 8 characters");
    setSaving(true);
    setError(null);
    try {
      await apiFetch("/admin/users", {
        method: "POST",
        body: JSON.stringify({ username: name, email: email.trim() || null, role, initial_password: password }),
      });
      setUsername("");
      setEmail("");
      setPassword("");
      onCreated(name, role);
    } catch (err) {
      setError(`Couldn't create ${name}: ${err instanceof Error ? err.message : "try again"}`);
    } finally {
      setSaving(false);
    }
  };

  const hint = ROLES.find((r) => r.value === role)?.hint;

  return (
    <Panel title="Add a user">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextInput
          label="Username"
          showLabel
          required
          minLength={3}
          maxLength={50}
          autoComplete="off"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <TextInput
          label="Email (optional)"
          showLabel
          type="email"
          maxLength={100}
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div>
          <Select label="Role" showLabel value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
          {hint && <p className="mt-1.5 text-[12px] text-fg-3">{hint}</p>}
        </div>
        <div>
          <TextInput
            label="Temporary password"
            showLabel
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className="mt-1.5 text-[12px] text-fg-3">At least 8 characters. Share it with the user directly</p>
        </div>
        {error && (
          <p role="alert" className="text-[13px] text-neg">
            {error}
          </p>
        )}
        <button type="submit" disabled={saving} className={buttonClass("primary", "md", "w-full")}>
          {saving ? "Creating" : "Create user"}
        </button>
      </form>
    </Panel>
  );
}
