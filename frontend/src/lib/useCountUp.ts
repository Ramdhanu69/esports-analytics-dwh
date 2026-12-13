"use client";

import { useEffect, useRef, useState } from "react";

/** True when the OS asks for less motion or the user turned on reduced motion in Settings */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.motion === "reduce"
  );
}

/**
 * Tweens a number from its previous value to the new one (from 0 the first time).
 * Returns null while there is no value yet.
 */
export function useCountUp(target: number | null | undefined, duration = 500): number | null {
  const valid = typeof target === "number" && Number.isFinite(target);
  const [value, setValue] = useState<number | null>(valid ? 0 : null);
  const previous = useRef<number | null>(null);

  useEffect(() => {
    if (!valid) {
      setValue(null);
      return;
    }
    const to = target as number;
    const from = previous.current ?? 0;
    previous.current = to;
    if (from === to || prefersReducedMotion()) {
      setValue(to);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(from + (to - from) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, valid, duration]);

  return value;
}
