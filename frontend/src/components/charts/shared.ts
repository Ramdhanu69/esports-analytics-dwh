"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/useCountUp";

/**
 * Fixed chart color per game_key (tailwind game.1-3), checked as a categorical set on the
 * panel surface with the dataviz palette validator. Games past the third share a neutral.
 */
const GAME_COLORS = ["#3D7BFF", "#86AA00", "#D9609E"];

export function gameColor(gameKey: number): string {
  return GAME_COLORS[gameKey - 1] ?? "#7A8296";
}

/** The app's one easing curve, cubic-bezier(0.22, 1, 0.36, 1), as a function */
export function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

/** Width of an element, kept current as it resizes. 0 until measured. */
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A round axis top and step for values up to max, e.g. 2,412 -> top 2,500, step 500 */
export function niceScale(max: number, tickCount = 4): { top: number; step: number; ticks: number[] } {
  if (!(max > 0)) return { top: 1, step: 1, ticks: [0, 1] };
  const magnitude = Math.pow(10, Math.floor(Math.log10(max / tickCount)));
  // The smallest round step that needs at most tickCount + 1 intervals: 105 -> 0, 25 ... 125
  const nice = [1, 2, 2.5, 5, 10].find((m) => Math.ceil(max / (m * magnitude)) <= tickCount + 1) ?? 10;
  const step = nice * magnitude;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(+v.toFixed(6));
  return { top, step, ticks };
}

/** Axis label: in full under 10,000, compact above (10K, 20K) */
export function axisNumber(n: number): string {
  if (Math.abs(n) >= 10000) return `${+(n / 1000).toFixed(1)}K`;
  return n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

/**
 * Tweens a set of keyed numbers to new targets over `duration` ms. New keys start from 0.
 * `stagger` delays each key by its index, for a left-to-right wave on first reveal.
 * An interrupted tween continues from wherever it got to.
 */
export function useTweenedMap(
  targets: { key: string; value: number }[],
  { duration = 360, stagger = 0 }: { duration?: number; stagger?: number } = {},
): Record<string, number> {
  const [current, setCurrent] = useState<Record<string, number>>({});
  const live = useRef<Record<string, number>>({});
  const signature = targets.map((t) => `${t.key}:${t.value}`).join("|");

  useEffect(() => {
    const to: Record<string, number> = {};
    targets.forEach((t) => (to[t.key] = t.value));
    const from = { ...live.current };

    if (prefersReducedMotion()) {
      live.current = to;
      setCurrent(to);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const next: Record<string, number> = {};
      let done = true;
      targets.forEach((t, i) => {
        const p = Math.min(1, Math.max(0, (now - start - i * stagger) / duration));
        if (p < 1) done = false;
        const a = from[t.key] ?? 0;
        next[t.key] = a + (t.value - a) * easeOut(p);
      });
      live.current = next;
      setCurrent(next);
      if (!done) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Re-run only when the targets themselves change, not on every new array identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, duration, stagger]);

  return current;
}
