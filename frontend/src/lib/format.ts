/**
 * One format for every figure and date on screen.
 * Numbers use en-IN grouping (prize pools are INR). Dates use the timezone chosen in Settings,
 * or the browser's own when none is saved.
 */

const LOCALE = "en-IN";
const MINUS = "−";

function timeZone(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return localStorage.getItem("matchintel_tz") || undefined;
  } catch {
    return undefined;
  }
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function fmtInt(value: unknown): string {
  return num(value).toLocaleString(LOCALE, { maximumFractionDigits: 0 });
}

export function fmtDec(value: unknown, digits = 2): string {
  return num(value).toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtPct(value: unknown, digits = 1): string {
  return `${fmtDec(value, digits)}%`;
}

/** Signed change with a real minus sign, e.g. "+4.2%" or "−3.1%" */
export function fmtSignedPct(value: number, digits = 1): string {
  const abs = Math.abs(value).toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${value > 0 ? "+" : value < 0 ? MINUS : ""}${abs}%`;
}

export function fmtInr(value: unknown): string {
  return num(value).toLocaleString(LOCALE, { style: "currency", currency: "INR", maximumFractionDigits: 0 });
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric", timeZone: timeZone() });
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(LOCALE, { dateStyle: "medium", timeStyle: "short", timeZone: timeZone() });
}

/** Short axis date, e.g. "4 Nov" */
export function fmtDayMonth(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(LOCALE, { day: "numeric", month: "short", timeZone: timeZone() });
}

/** A "YYYY-MM" bucket as "Oct 2026" (or "October 2026" with long = true). No timezone shift. */
export function fmtMonth(bucket: string, long = false): string {
  const [y, m] = bucket.split("-").map(Number);
  if (!y || !m) return bucket;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(LOCALE, {
    month: long ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Labels for the time-analysis buckets returned by the API */
export function fmtBucket(bucket: string, kind: string): string {
  if (kind === "month") return fmtMonth(bucket);
  if (kind === "day") {
    const [y, m, d] = bucket.split("-").map(Number);
    if (!y || !m || !d) return bucket;
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }
  if (kind === "week") {
    const match = bucket.match(/^(\d{4})-W(\d{1,2})$/);
    return match ? `Week ${Number(match[2])}, ${match[1]}` : bucket;
  }
  if (kind === "quarter") {
    const match = bucket.match(/^(\d{4})-Q(\d)$/);
    return match ? `Q${match[2]} ${match[1]}` : bucket;
  }
  return bucket;
}

/** Shorter labels for chart axes */
export function fmtBucketShort(bucket: string, kind: string): string {
  if (kind === "month") {
    const [y, m] = bucket.split("-").map(Number);
    if (!y || !m) return bucket;
    const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(LOCALE, { month: "short", timeZone: "UTC" });
    // January carries the year, so a run of months across two years stays readable
    return m === 1 ? `${month} ’${String(y).slice(2)}` : month;
  }
  if (kind === "week") {
    const match = bucket.match(/^(\d{4})-W(\d{1,2})$/);
    return match ? `W${Number(match[2])}` : bucket;
  }
  if (kind === "quarter") {
    const match = bucket.match(/^(\d{4})-Q(\d)$/);
    return match ? `Q${match[2]} ${match[1].slice(2)}` : bucket;
  }
  if (kind === "day") {
    const [, m, d] = bucket.split("-").map(Number);
    return m && d ? `${d}/${m}` : bucket;
  }
  return bucket;
}
