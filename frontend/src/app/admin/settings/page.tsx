"use client";

import React, { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { apiFetch, PaginatedResult } from "@/lib/api";

export default function AdminSettingsPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [healthDetails, setHealthDetails] = useState<any | null>(null);
  const [viewsStatus, setViewsStatus] = useState<any[]>([]);
  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("analyst");
  const [newPassword, setNewPassword] = useState("");
  const [refreshingViews, setRefreshingViews] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchUsers = () => {
    apiFetch<{ data: PaginatedResult<any> }>("/admin/users?page=1&page_size=20")
      .then((res) => setUsers(res.data.items))
      .catch((err) => console.error(err));
  };

  const fetchOpsData = () => {
    Promise.all([
      apiFetch<{ data: any }>("/admin/health/details"),
      apiFetch<{ data: any[] }>("/admin/views/status"),
    ])
      .then(([healthRes, viewsRes]) => {
        setHealthDetails(healthRes.data);
        setViewsStatus(viewsRes.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchUsers();
    fetchOpsData();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/users", {
        method: "POST",
        body: JSON.stringify({
          username: newUsername.trim(),
          email: newEmail.trim() || null,
          role: newRole,
          initial_password: newPassword,
        }),
      });
      alert(`User ${newUsername} created successfully.`);
      setNewUsername("");
      setNewEmail("");
      setNewPassword("");
      fetchUsers();
    } catch (err: any) {
      alert(`Error creating user: ${err.message}`);
    }
  };

  const toggleUserActive = async (id: string, currentStatus: boolean) => {
    try {
      await apiFetch(`/admin/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !currentStatus }),
      });
      fetchUsers();
    } catch (err: any) {
      alert(`Error updating user status: ${err.message}`);
    }
  };

  const resetPassword = async (id: string, username: string) => {
    if (!confirm(`Generate a secure temporary password for ${username}? This will revoke all their active sessions.`)) return;
    try {
      const res = await apiFetch<{ data: any }>(`/admin/users/${id}/reset-credential`, {
        method: "POST",
      });
      prompt("Copy the generated temporary password for the user:", res.data.temporary_password);
      fetchUsers();
    } catch (err: any) {
      alert(`Error resetting credential: ${err.message}`);
    }
  };

  const triggerViewRefresh = async () => {
    setRefreshingViews(true);
    try {
      await apiFetch("/admin/views/refresh", { method: "POST" });
      alert("All 4 materialized views refreshed successfully.");
      fetchOpsData();
    } catch (err: any) {
      alert(`Refresh failed: ${err.message}`);
    } finally {
      setRefreshingViews(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Admin & Operations Workstation</h1>
          <p className="text-sm text-muted">Role-based access management, cluster health diagnostics, and view refresh controls</p>
        </div>

        {/* Operational Health Details Strip */}
        {healthDetails && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div className="rounded border border-hairline bg-surface p-3">
              <span className="text-[11px] text-muted block uppercase">Database Status</span>
              <span className="font-bold text-teal-accent">{healthDetails.status}</span>
            </div>
            <div className="rounded border border-hairline bg-surface p-3">
              <span className="text-[11px] text-muted block uppercase">Cluster Size</span>
              <span className="font-mono font-bold text-foreground">{healthDetails.database_size}</span>
            </div>
            <div className="rounded border border-hairline bg-surface p-3">
              <span className="text-[11px] text-muted block uppercase">Match Partitions</span>
              <span className="font-mono font-bold text-foreground">{healthDetails.match_partitions} partitions</span>
            </div>
            <div className="rounded border border-hairline bg-surface p-3">
              <span className="text-[11px] text-muted block uppercase">Active Sessions</span>
              <span className="font-mono font-bold text-foreground">{healthDetails.active_sessions}</span>
            </div>
            <div className="rounded border border-hairline bg-surface p-3">
              <span className="text-[11px] text-muted block uppercase">Warehouse Rows</span>
              <span className="font-mono font-bold text-foreground">
                {(healthDetails.total_matches + healthDetails.total_performances).toLocaleString()}
              </span>
            </div>
          </div>
        )}

        {/* Materialized Views Management */}
        <div className="rounded-lg border border-hairline bg-surface p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">Materialized Views Status</h2>
              <p className="text-xs text-muted">Pre-computed analytics views refreshed concurrently</p>
            </div>
            <button
              onClick={triggerViewRefresh}
              disabled={refreshingViews}
              className="rounded bg-teal-accent px-3 py-1.5 text-xs font-semibold text-background hover:bg-teal-hover transition-colors disabled:opacity-50"
            >
              {refreshingViews ? "Refreshing Concurrently..." : "Refresh Views Now"}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline bg-background/50 font-semibold uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-2">View Name</th>
                  <th className="px-4 py-2 text-right">Row Count</th>
                  <th className="px-4 py-2 text-center">Last Status</th>
                  <th className="px-4 py-2">Last Refreshed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {viewsStatus.map((v) => (
                  <tr key={v.view_name} className="hover:bg-surface-hover">
                    <td className="px-4 py-2 font-mono font-medium text-foreground">{v.view_name}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-foreground">{v.row_count.toLocaleString()}</td>
                    <td className="px-4 py-2 text-center">
                      <span className="rounded bg-teal-accent/10 px-2 py-0.5 text-[10px] font-bold text-teal-accent">
                        {v.last_status}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-mono text-muted text-[11px]">
                      {v.last_refresh ? new Date(v.last_refresh).toLocaleString() : "System Init"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* User Provisioning & Management */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Create User Form */}
          <div className="rounded-lg border border-hairline bg-surface p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4">Provision Role-Bound Account</h2>
            <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-muted mb-1">Username:</label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="analyst_john"
                  className="w-full rounded border border-hairline bg-background px-3 py-2 text-foreground focus:border-teal-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-muted mb-1">Email (Optional):</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="john@organization.local"
                  className="w-full rounded border border-hairline bg-background px-3 py-2 text-foreground focus:border-teal-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-muted mb-1">Assigned Role:</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full rounded border border-hairline bg-background px-3 py-2 text-foreground focus:border-teal-accent focus:outline-none"
                >
                  <option value="viewer">Viewer (Read analytics)</option>
                  <option value="analyst">Analyst (Viewer + CSV Exports)</option>
                  <option value="reviewer">Reviewer (Analyst + Triage Alerts)</option>
                  <option value="admin">Administrator (Full ops & imports)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-muted mb-1">Initial Password (min 8 chars):</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded border border-hairline bg-background px-3 py-2 text-foreground focus:border-teal-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded bg-teal-accent py-2 text-xs font-semibold text-background hover:bg-teal-hover transition-colors"
              >
                Provision Account
              </button>
            </form>
          </div>

          {/* User Accounts List */}
          <div className="lg:col-span-2 rounded-lg border border-hairline bg-surface p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4">Active Organization Principals</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-hairline bg-background/50 font-semibold uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-3 py-2">Username</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2 text-center">Status</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {users.map((u) => (
                    <tr key={u.user_id} className="hover:bg-surface-hover">
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-foreground">{u.username}</span>
                        {u.email && <span className="block text-[11px] text-muted">{u.email}</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded bg-surface-hover px-2 py-0.5 font-mono text-[10px] font-bold text-teal-accent uppercase">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                          u.is_active ? "text-teal-accent" : "text-coral-alert"
                        }`}>
                          {u.is_active ? "ACTIVE" : "INACTIVE"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right space-x-2">
                        <button
                          onClick={() => toggleUserActive(u.user_id, u.is_active)}
                          className="rounded border border-hairline px-2 py-1 text-[10px] text-muted hover:text-foreground"
                        >
                          {u.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          onClick={() => resetPassword(u.user_id, u.username)}
                          className="rounded border border-hairline px-2 py-1 text-[10px] text-muted hover:border-amber-warning hover:text-amber-warning"
                        >
                          Reset Pass
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
