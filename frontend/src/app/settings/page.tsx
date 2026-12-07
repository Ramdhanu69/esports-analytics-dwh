"use client";

import React, { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { apiFetch, UserSession } from "@/lib/api";
import { CheckCircleIcon, ShieldIcon } from "@/components/icons";

export default function SettingsPage() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [density, setDensity] = useState<string>("comfortable");
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [timezone, setTimezone] = useState<string>("UTC");
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  useEffect(() => {
    apiFetch<{ data: UserSession }>("/auth/me")
      .then((res) => setSession(res.data))
      .catch(() => {});

    try {
      const storedDensity = localStorage.getItem("matchintel_density");
      if (storedDensity) setDensity(storedDensity);

      const storedMotion = localStorage.getItem("matchintel_reduced_motion");
      if (storedMotion) setReducedMotion(storedMotion === "true");

      const storedTz = localStorage.getItem("matchintel_tz");
      if (storedTz) setTimezone(storedTz);
    } catch {}
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem("matchintel_density", density);
      localStorage.setItem("matchintel_reduced_motion", String(reducedMotion));
      localStorage.setItem("matchintel_tz", timezone);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch {}
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">User Preferences &amp; Settings</h1>
            <p className="text-sm text-muted">Manage your workstation display preferences, timezone, and active session</p>
          </div>
          {savedNotice && (
            <div className="flex items-center space-x-1.5 rounded bg-emerald-success/10 border border-emerald-success/30 px-3 py-1.5 text-xs text-emerald-success font-semibold">
              <CheckCircleIcon className="h-4 w-4" />
              <span>Preferences Saved</span>
            </div>
          )}
        </div>

        {/* User Account Info Card */}
        <div className="rounded-lg border border-hairline bg-surface p-6 space-y-4">
          <div className="flex items-center space-x-3 border-b border-hairline pb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-teal-accent/10 border border-teal-accent/30 text-teal-accent font-bold font-mono text-lg">
              {session?.username ? session.username.slice(0, 2).toUpperCase() : "US"}
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">{session?.username || "Authenticated User"}</h2>
              <p className="text-xs text-muted">Role: <strong className="text-teal-accent uppercase">{session?.role || "Viewer"}</strong></p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-muted block">Session Authentication:</span>
              <span className="font-mono text-foreground">HttpOnly / Argon2id Cookie</span>
            </div>
            <div>
              <span className="text-muted block">User ID:</span>
              <span className="font-mono text-foreground">{session?.user_id || "Active Session"}</span>
            </div>
          </div>
        </div>

        {/* Preferences Form */}
        <form onSubmit={handleSave} className="rounded-lg border border-hairline bg-surface p-6 space-y-6">
          <h2 className="text-sm font-bold uppercase text-foreground">Workstation Display Preferences</h2>

          {/* Table Density */}
          <div>
            <label className="text-xs font-semibold text-muted block mb-2">Table Row Density:</label>
            <div className="flex space-x-4">
              {["comfortable", "compact"].map((d) => (
                <label key={d} className="flex items-center space-x-2 text-xs text-foreground cursor-pointer">
                  <input
                    type="radio"
                    name="density"
                    value={d}
                    checked={density === d}
                    onChange={(e) => setDensity(e.target.value)}
                    className="accent-teal-accent"
                  />
                  <span className="capitalize">{d}</span>
                </label>
              ))}
            </div>
            <p className="text-[11px] text-muted mt-1">
              Compact density increases vertical information density for large analytical displays.
            </p>
          </div>

          {/* Reduced Motion */}
          <div>
            <label className="flex items-center space-x-2 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="accent-teal-accent"
              />
              <span className="font-semibold">Enable Reduced Motion Mode</span>
            </label>
            <p className="text-[11px] text-muted mt-1">
              Suppresses decorative transitions, chart expansions, and non-essential CSS animations.
            </p>
          </div>

          {/* Timezone */}
          <div>
            <label className="text-xs font-semibold text-muted block mb-1.5">Reporting Timezone:</label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="rounded border border-hairline bg-surfaceElevated px-3 py-1.5 text-xs text-foreground focus:border-teal-accent focus:outline-none"
            >
              <option value="UTC">UTC (Coordinated Universal Time)</option>
              <option value="Asia/Kolkata">Asia/Kolkata (IST +05:30)</option>
              <option value="America/New_York">America/New_York (EST / EDT)</option>
              <option value="Europe/Berlin">Europe/Berlin (CET / CEST)</option>
            </select>
          </div>

          <div className="pt-4 border-t border-hairline flex justify-end">
            <button
              type="submit"
              className="rounded bg-teal-accent px-4 py-2 text-xs font-bold text-canvas hover:bg-teal-accent/90 transition-colors"
            >
              Save Preferences
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
