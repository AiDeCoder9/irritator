// How long food and drinks are kept. Pure, so it can be tested alone.

const DAY_MS = 24 * 60 * 60_000;

/** Meals and drinks are kept for a year. Check-ins and workouts are kept for good. */
export const FOOD_KEEP_DAYS = 365;
export const WATER_KEEP_DAYS = 365;

/** The items from the last `days` days. Items with a time `t` older than that are dropped. */
export function keepRecent<T extends { t: number }>(items: T[], now: number, days: number): T[] {
  const cutoff = now - days * DAY_MS;
  return items.filter((x) => x.t >= cutoff);
}
