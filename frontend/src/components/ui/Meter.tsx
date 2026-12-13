import React from "react";

/** A thin bar for one value against a maximum, e.g. points against the leader */
export function Meter({
  value,
  max,
  tone = "accent",
  className = "w-20",
}: {
  value: number;
  max: number;
  tone?: "accent" | "signal" | "neutral";
  className?: string;
}) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const fill = tone === "signal" ? "bg-signal" : tone === "neutral" ? "bg-fg-3" : "bg-accent-bright";
  return (
    <span className={`inline-block h-1 overflow-hidden rounded-full bg-raised align-middle ${className}`} aria-hidden="true">
      <span className={`meter-fill rounded-full ${fill}`} style={{ transform: `scaleX(${share})` }} />
    </span>
  );
}
