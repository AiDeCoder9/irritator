// Calendar-day helpers. Stepping by a fixed 24 hours drifts by an hour when the clocks change, so a day can be skipped or repeated.
// These step by calendar days and keep the time of day.

/** The time `n` calendar days after (or before, if n is negative) `ts`, at the same clock time. */
export function addDays(ts: number, n: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** The same day at 12:00 local time, the safe point for date arithmetic (never near a clock change). */
export function noonOn(ts: number): number {
  const d = new Date(ts);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
}

/** Whole calendar days from `a` to `b` (positive when b is later), ignoring the time of day. */
export function daysBetween(a: number, b: number): number {
  const da = new Date(a);
  const db = new Date(b);
  return Math.round((Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) - Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86_400_000);
}
