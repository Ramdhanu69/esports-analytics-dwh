"use client";

import Link from "next/link";
import React from "react";
import { useCountUp } from "@/lib/useCountUp";
import { fmtInt } from "@/lib/format";

export interface Change {
  /** Signed percent or amount, already formatted, e.g. "+4.2%" */
  text: string;
  /** What it compares to, e.g. "vs September" */
  against: string;
  /** Whether this change is good news */
  good: boolean | null;
}

/**
 * A label, a figure and, optionally, a caption or a change with what it compares to.
 * Numeric values count up to new values. Only cards with an href react to hover,
 * so nothing looks clickable that isn't.
 */
export function StatCard({
  label,
  value,
  format = fmtInt,
  display,
  caption,
  change,
  href,
  tone,
  loading,
}: {
  label: string;
  value?: number | null;
  format?: (n: number) => string;
  /** Text figure instead of a number, e.g. a team name */
  display?: string | null;
  caption?: React.ReactNode;
  change?: Change | null;
  href?: string;
  tone?: "warn";
  loading?: boolean;
}) {
  const animated = useCountUp(value ?? null);
  const figure = display ?? (animated === null ? null : format(animated));

  const body = (
    <>
      <p className="text-[13px] text-fg-2">{label}</p>
      {loading && figure === null ? (
        <div className="skeleton mt-3 h-8 w-24" aria-hidden="true" />
      ) : (
        <p
          className={`mt-2 truncate font-num text-figure font-semibold ${tone === "warn" ? "text-warn" : "text-fg"}`}
          title={display ?? undefined}
        >
          {figure ?? "—"}
        </p>
      )}
      {change ? (
        <p className="mt-1 text-[13px] text-fg-3">
          <span className={change.good === null ? "text-fg-2" : change.good ? "text-signal" : "text-neg"}>{change.text}</span>{" "}
          {change.against}
        </p>
      ) : caption ? (
        <p className="mt-1 truncate text-[13px] text-fg-3">{caption}</p>
      ) : null}
    </>
  );

  const frame = "block rounded-card border border-line bg-panel p-5";

  if (href) {
    return (
      <Link
        href={href}
        className={`${frame} transition-[transform,border-color,background-color] duration-fast ease-standard hover:-translate-y-0.5 hover:border-line-strong active:scale-[0.98]`}
      >
        {body}
      </Link>
    );
  }
  return <div className={frame}>{body}</div>;
}
