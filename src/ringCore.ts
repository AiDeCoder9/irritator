/**
 * Alarm that rings again until it is dismissed. The first ring is the alarm time; each ring after it
 * comes `snoozeMin` minutes later, for up to `HORIZON_MIN` minutes, so it also works with the app closed.
 */
export const SNOOZE_CHOICES = [1, 2, 3, 5, 10, 15] as const;
export const DEFAULT_SNOOZE_MIN = 5;
export const HORIZON_MIN = 180;
export const MAX_RINGS = 60;

const MIN = 60_000;

export const cleanSnooze = (m: unknown): number =>
  typeof m === 'number' && Number.isFinite(m) && m >= 1 && m <= 60 ? Math.round(m) : DEFAULT_SNOOZE_MIN;

/** Times of the rings after the first, strictly after `from` (default: the alarm itself). */
export function reRingTimes(alarmAt: number, snoozeMin: number, from = alarmAt): number[] {
  const step = cleanSnooze(snoozeMin) * MIN;
  const out: number[] = [];
  for (let k = 1; k <= MAX_RINGS && k * step <= HORIZON_MIN * MIN; k++) {
    const t = alarmAt + k * step;
    if (t > from) out.push(t);
  }
  return out;
}

/** The next ring after `now`, or null when none is left in the plan. */
export const nextRing = (alarmAt: number, snoozeMin: number, now: number): number | null => reRingTimes(alarmAt, snoozeMin, now)[0] ?? null;

/** How many times it has rung by `now` (0 before the alarm). */
export const ringsSoFar = (alarmAt: number, snoozeMin: number, now: number): number =>
  now < alarmAt ? 0 : 1 + Math.min(MAX_RINGS, Math.floor((now - alarmAt) / (cleanSnooze(snoozeMin) * MIN)));
