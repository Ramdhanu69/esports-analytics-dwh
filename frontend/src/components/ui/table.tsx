import React from "react";
import { ChevronRightIcon } from "@/components/icons";
import { buttonClass } from "./controls";
import { fmtInt } from "@/lib/format";

/**
 * Shared table styling. Rows take their height from --row-h, which the compact
 * density setting shortens. Numbers align right in Barlow with tabular figures.
 */
export const table = {
  // relative: keeps absolutely positioned sr-only labels inside the scroll area on narrow screens
  wrap: "relative overflow-x-auto",
  table: "w-full border-collapse text-left text-[13px]",
  headRow: "border-b border-line",
  th: "h-9 whitespace-nowrap px-4 text-[12px] font-normal text-fg-3 first:pl-5 last:pr-5",
  thNum: "h-9 whitespace-nowrap px-4 text-right text-[12px] font-normal text-fg-3 first:pl-5 last:pr-5",
  row: "border-b border-line last:border-b-0 transition-colors duration-fast ease-standard hover:bg-raised/60",
  td: "h-row whitespace-nowrap px-4 text-fg-2 first:pl-5 last:pr-5",
  tdNum: "h-row whitespace-nowrap px-4 text-right font-num tabular-nums text-fg first:pl-5 last:pr-5",
  /** Numeric cell without a text color, for cells that set their own */
  num: "h-row whitespace-nowrap px-4 text-right font-num tabular-nums first:pl-5 last:pr-5",
  tdMain: "h-row whitespace-nowrap px-4 text-fg first:pl-5 last:pr-5",
};

export function Pagination({
  page,
  totalPages,
  total,
  noun,
  onChange,
}: {
  page: number;
  totalPages: number;
  total?: number;
  /** Plural noun for the total, e.g. "players" */
  noun?: string;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1 && total === undefined) return null;
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line px-4 py-3 text-[13px] text-fg-3">
      <span>
        Page <span className="font-num tabular-nums text-fg-2">{fmtInt(page)}</span> of{" "}
        <span className="font-num tabular-nums text-fg-2">{fmtInt(Math.max(totalPages, 1))}</span>
        {total !== undefined && noun && (
          <span className="hidden sm:inline">
            , <span className="font-num tabular-nums text-fg-2">{fmtInt(total)}</span> {noun}
          </span>
        )}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          className={buttonClass("secondary", "sm")}
          aria-label="Previous page"
        >
          <ChevronRightIcon size={14} className="rotate-180" />
          Previous
        </button>
        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          className={buttonClass("secondary", "sm")}
          aria-label="Next page"
        >
          Next
          <ChevronRightIcon size={14} />
        </button>
      </div>
    </div>
  );
}

/** Placeholder rows while a table loads for the first time */
export function TableSkeleton({ rows = 8, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-0" aria-hidden="true">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex h-row items-center gap-6 border-b border-line px-4 last:border-b-0">
          {Array.from({ length: cols }, (_, c) => (
            <div key={c} className="skeleton h-3" style={{ width: c === 0 ? 120 : 64, opacity: 1 - r * 0.08 }} />
          ))}
        </div>
      ))}
    </div>
  );
}
