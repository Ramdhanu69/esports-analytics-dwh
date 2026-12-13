"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "@/components/AppLayout";
import { PREFERENCES_EVENT } from "@/lib/preferences";
import { fmtDateTime } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/layout";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/controls";

type Density = "comfortable" | "compact";
type Motion = "full" | "reduce";

const DENSITY_OPTIONS: { value: Density; label: string }[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
];

const MOTION_OPTIONS: { value: Motion; label: string }[] = [
  { value: "full", label: "Full" },
  { value: "reduce", label: "Reduced" },
];

const TIMEZONES = [
  { value: "UTC", label: "UTC" },
  { value: "Asia/Kolkata", label: "India (IST)" },
  { value: "Europe/Berlin", label: "Central Europe (CET)" },
  { value: "America/New_York", label: "US Eastern (ET)" },
];

const ROLE_ACCESS: Record<string, string> = {
  viewer: "Read analytics",
  analyst: "Read analytics and download exports",
  reviewer: "Read analytics, download exports and review integrity alerts",
  admin: "Everything, including data imports and user accounts",
};

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Save one preference and let the shell re-apply it right away */
function save(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage blocked: the choice lasts until the page reloads
  }
  window.dispatchEvent(new Event(PREFERENCES_EVENT));
}

export default function SettingsPage() {
  const session = useSession();
  const [density, setDensity] = useState<Density>("comfortable");
  const [motion, setMotion] = useState<Motion>("full");
  const [timezone, setTimezone] = useState("");
  const [systemReduced, setSystemReduced] = useState(false);
  const [browserZone, setBrowserZone] = useState("");
  const [now, setNow] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  // Preferences live in this browser, so read them after mount
  useEffect(() => {
    setDensity(read("matchintel_density") === "compact" ? "compact" : "comfortable");
    setMotion(read("matchintel_reduced_motion") === "true" ? "reduce" : "full");
    setTimezone(read("matchintel_tz") ?? "");
    setSystemReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setBrowserZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    setNow(new Date().toISOString());
  }, []);

  const changeDensity = (v: Density) => {
    setDensity(v);
    save("matchintel_density", v);
    setSaved(v === "compact" ? "Compact rows saved" : "Comfortable rows saved");
  };
  const changeMotion = (v: Motion) => {
    setMotion(v);
    save("matchintel_reduced_motion", String(v === "reduce"));
    setSaved(v === "reduce" ? "Reduced motion saved" : "Full motion saved");
  };
  const changeTimezone = (v: string) => {
    setTimezone(v);
    save("matchintel_tz", v || null);
    setSaved("Time zone saved");
  };

  const role = session?.role ?? "";

  return (
    <div className="route-enter max-w-[880px] space-y-6">
      <PageHeader title="Settings" description="Your account, and how this browser shows tables, motion and dates" />

      <Panel title="Account">
        <div className="flex items-center gap-4">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line-strong bg-raised text-[14px] font-medium text-fg-2">
            {session?.username?.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[16px] font-medium text-fg">{session?.username ?? "Loading account"}</p>
            {session?.email && <p className="truncate text-[13px] text-fg-3">{session.email}</p>}
          </div>
        </div>
        <dl className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-[160px_1fr]">
          <dt className="text-[13px] text-fg-3">Role</dt>
          <dd className="text-[14px] text-fg">
            {role ? role.charAt(0).toUpperCase() + role.slice(1) : "—"}
            {ROLE_ACCESS[role] && <span className="mt-0.5 block text-[13px] text-fg-3">{ROLE_ACCESS[role]}</span>}
          </dd>
        </dl>
      </Panel>

      <Panel title="Display" description="Changes apply at once and are saved in this browser only">
        <div className="divide-y divide-line">
          <SettingRow
            title="Table rows"
            hint={density === "compact" ? "32px rows fit more players and matches on screen" : "36px rows, easier to scan"}
          >
            <Segmented label="Table rows" options={DENSITY_OPTIONS} value={density} onChange={changeDensity} />
          </SettingRow>

          <SettingRow
            title="Motion"
            hint={
              systemReduced
                ? "Your system already asks for reduced motion, so animation stays off either way"
                : "Reduced turns off chart animations, number count-ups and page transitions"
            }
          >
            <Segmented label="Motion" options={MOTION_OPTIONS} value={motion} onChange={changeMotion} />
          </SettingRow>

          <SettingRow title="Time zone" hint={now ? `Dates show as ${fmtDateTime(now)}` : "Used for every date and time"}>
            <Select label="Time zone" value={timezone} onChange={(e) => changeTimezone(e.target.value)} className="w-56">
              <option value="">Browser default{browserZone ? ` (${browserZone})` : ""}</option>
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </Select>
          </SettingRow>
        </div>
        <p role="status" className="mt-4 min-h-[20px] text-[13px] text-fg-3">
          {saved}
        </p>
      </Panel>
    </div>
  );
}

function SettingRow({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-[14px] text-fg">{title}</p>
        <p className="mt-0.5 text-[13px] text-fg-3">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
