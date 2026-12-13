"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useApi } from "@/lib/useApi";
import { fmtInt } from "@/lib/format";
import { FilterBar, PageHeader, Panel } from "@/components/ui/layout";
import { Select, TextInput, buttonClass } from "@/components/ui/controls";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { table, TableSkeleton } from "@/components/ui/table";
import { SearchIcon, SwapIcon } from "@/components/icons";

interface TeamEntry {
  team_key: number;
  team_name: string;
  country: string | null;
  region: string | null;
  founded_year: number | null;
}

export default function TeamsDirectoryPage() {
  const teams = useApi<TeamEntry[]>("/teams");
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("");

  const all = useMemo(() => teams.data ?? [], [teams.data]);
  const regions = useMemo(() => Array.from(new Set(all.map((t) => t.region).filter(Boolean) as string[])).sort(), [all]);
  const q = search.trim().toLowerCase();
  const shown = all.filter(
    (t) =>
      (!q || t.team_name.toLowerCase().includes(q) || (t.country ?? "").toLowerCase().includes(q)) &&
      (!region || t.region === region),
  );

  return (
    <div className="route-enter space-y-6">
      <PageHeader
        title="Teams"
        description={teams.data ? `${fmtInt(all.length)} teams across ${fmtInt(regions.length)} regions` : "Every team in the dataset"}
        actions={
          <Link href="/teams/compare" className={buttonClass("primary")}>
            <SwapIcon size={14} />
            Compare teams
          </Link>
        }
      />

      <FilterBar>
        <TextInput
          label="Search teams"
          placeholder="Team or country"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          icon={<SearchIcon size={14} />}
          className="w-full sm:w-72"
        />
        <Select label="Region" value={region} onChange={(e) => setRegion(e.target.value)} className="w-44">
          <option value="">All regions</option>
          {regions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
        {(search || region) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setRegion("");
            }}
            className={buttonClass("ghost")}
          >
            Reset filters
          </button>
        )}
      </FilterBar>

      <Panel bodyClassName="p-0">
        {teams.error && !teams.data ? (
          <ErrorState what="teams" message={teams.error} onRetry={teams.retry} className="px-5" />
        ) : teams.initialLoading ? (
          <TableSkeleton rows={10} cols={5} />
        ) : !shown.length ? (
          <EmptyState title="No teams match these filters" className="px-5">
            Try another name or country, or choose All regions.
          </EmptyState>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr className={table.headRow}>
                  <th className={table.th}>Team</th>
                  <th className={table.th}>Region</th>
                  <th className={table.th}>Country</th>
                  <th className={table.thNum}>Founded</th>
                  <th className={table.th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((t) => (
                  <tr key={t.team_key} className={table.row}>
                    <td className={table.tdMain}>{t.team_name}</td>
                    <td className={table.td}>{t.region ?? "—"}</td>
                    <td className={table.td}>{t.country ?? "—"}</td>
                    <td className={`${table.num} text-fg-2`}>{t.founded_year ?? "—"}</td>
                    <td className={`${table.td} w-32 text-right`}>
                      <Link
                        href={`/teams/compare?team_a=${t.team_key}`}
                        className={buttonClass("ghost", "sm")}
                        aria-label={`Compare ${t.team_name} with another team`}
                      >
                        Compare
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
