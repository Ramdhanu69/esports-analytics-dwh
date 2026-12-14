"use client";

import React, { useState } from "react";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import { useApi } from "@/lib/useApi";
import { fmtBucket, fmtBucketShort, fmtDec, fmtInt } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/layout";
import { Segmented } from "@/components/ui/Segmented";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { table, TableSkeleton } from "@/components/ui/table";
import { BarChart } from "@/components/charts/BarChart";

type Bucket = "day" | "week" | "month" | "quarter" | "year";

const BUCKETS: { value: Bucket; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
  { value: "year", label: "Year" },
];

interface Row {
  time_bucket: string;
  total_matches: number;
  active_tournaments: number;
  avg_duration_min: number;
}

export default function TimeAnalysisPage() {
  const [bucket, setBucket] = useState<Bucket>("month");
  const { selectedGameId, availableGames } = useGlobalScope();
  const gameName = availableGames.find((g) => g.game_key === selectedGameId)?.game_name ?? null;

  const params = new URLSearchParams({ bucket });
  if (selectedGameId) params.set("game_id", String(selectedGameId));
  const timeline = useApi<Row[]>(`/time-analysis?${params.toString()}`);

  const rows = timeline.data ?? [];
  // With no rows on screen, a reload or a failure must not read as "no matches"
  const loading = !rows.length && timeline.loading;
  const failed = !rows.length && Boolean(timeline.error);
  const bars = rows.map((r) => ({
    key: r.time_bucket,
    label: fmtBucket(r.time_bucket, bucket),
    short: fmtBucketShort(r.time_bucket, bucket),
    value: Number(r.total_matches),
  }));
  const noun = BUCKETS.find((b) => b.value === bucket)!.label.toLowerCase();

  return (
    <div className="route-enter space-y-6">
      <PageHeader
        title="Time analysis"
        description={`Matches, active tournaments and average match length per ${noun}, ${gameName ?? "all games"}`}
        actions={<Segmented label="Group by" options={BUCKETS} value={bucket} onChange={setBucket} />}
      />

      <Panel title={`Matches per ${noun}`} description="The most recent period is highlighted">
        {failed ? (
          <ErrorState what="the timeline" message={timeline.error} onRetry={timeline.retry} />
        ) : loading ? (
          <Skeleton className="h-[312px] w-full" />
        ) : bars.length === 0 ? (
          <EmptyState title="No matches in this period">Try another game in the top bar.</EmptyState>
        ) : (
          <BarChart
            data={bars}
            unit="matches"
            height={260}
            label={`Matches per ${noun}, ${gameName ?? "all games"}`}
            busy={timeline.busy}
          />
        )}
      </Panel>

      <Panel title="By period" bodyClassName="px-0 pb-0 pt-3">
        {failed ? (
          <ErrorState what="the periods" message={timeline.error} onRetry={timeline.retry} className="px-5" />
        ) : loading ? (
          <TableSkeleton cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState title="Nothing to list" className="px-5" />
        ) : (
          <div className={`${table.wrap} transition-opacity duration-base ease-standard ${timeline.busy ? "opacity-50" : ""}`}>
            <table className={table.table}>
              <thead>
                <tr className={table.headRow}>
                  <th className={table.th}>Period</th>
                  <th className={table.thNum}>Matches</th>
                  <th className={table.thNum}>Active tournaments</th>
                  <th className={table.thNum}>Average match</th>
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((r) => (
                  <tr key={r.time_bucket} className={table.row}>
                    <td className={table.tdMain}>{fmtBucket(r.time_bucket, bucket)}</td>
                    <td className={table.tdNum}>{fmtInt(r.total_matches)}</td>
                    <td className={table.tdNum}>{fmtInt(r.active_tournaments)}</td>
                    <td className={table.tdNum}>
                      {fmtDec(r.avg_duration_min, 1)} <span className="font-sans text-fg-3">min</span>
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
