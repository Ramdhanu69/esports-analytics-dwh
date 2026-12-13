import React from "react";

export interface FormResult {
  id: string | number;
  win: boolean;
  /** Shown on hover, e.g. "Win vs Team Nova, 4 Nov" */
  detail?: string;
}

/**
 * Recent form as a row of ticks, oldest on the left: lime for a win, muted red for a loss.
 * The product's signature detail: used on the player header and in Recent form only.
 */
export function FormStrip({ results, size = "md" }: { results: FormResult[]; size?: "sm" | "md" }) {
  if (results.length === 0) return null;
  const wins = results.filter((r) => r.win).length;
  const tick = size === "sm" ? "h-3 w-1" : "h-4 w-1.5";

  return (
    <div
      role="img"
      aria-label={`Last ${results.length} matches: ${wins} won, ${results.length - wins} lost`}
      className="inline-flex items-end gap-[3px]"
    >
      {results.map((r, i) => (
        <span
          key={r.id}
          title={r.detail ?? (r.win ? "Win" : "Loss")}
          className={`${tick} rounded-[2px] ${r.win ? "bg-signal" : "bg-neg/60"} animate-pop-in`}
          style={{ animationDelay: `${Math.min(i, 9) * 30}ms` }}
        />
      ))}
    </div>
  );
}
