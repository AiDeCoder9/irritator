// 4-week check-in: compares the real weight trend with the pace the target date needs.
import { paceVerdict, projectedDays } from './feasibility';
import { cardById, daysUntil, type Target, ymdOf } from './targetCore';

const DAY = 86_400_000;
const MONTH = 30.44;
export const CHECKIN_DAYS = 28;

export type Checkin = {
  state: 'ahead' | 'on-track' | 'behind' | 'need-data';
  /** kg moved toward the target since the target started (never below 0 in the shown text). */
  doneKg: number;
  perMonth: number;
  neededPerMonth: number;
  /** New date that fits the real pace, or null when it cannot be worked out. */
  newDate: string | null;
  /** Waist change in cm over the same window, or null. */
  waistCm: number | null;
  line: string;
};

const r1 = (x: number) => Math.round(x * 10) / 10;

/** Is a check-in due? 28 days since the target started or was last checked. */
export function checkinDue(t: Target | null, now: number): boolean {
  if (!t) return false;
  const since = Math.max(t.startedAt, t.checkedAt ?? 0);
  return now - since >= CHECKIN_DAYS * DAY;
}

export function checkinFor(
  t: Target,
  log: { t: number; kg: number }[],
  waist: { date: string; v: number }[],
  now: number,
): Checkin | null {
  const card = cardById(t.card);
  if (!card || !t.sizeKg || !t.date || (card.direction !== 'gain' && card.direction !== 'loss')) return null;
  const left = daysUntil(t.date, now);
  const total = Math.max(1, Math.round((new Date(t.date + 'T23:59:00').getTime() - t.startedAt) / DAY));
  const neededPerMonth = t.sizeKg / (total / MONTH);
  const from = Math.max(t.startedAt, now - 56 * DAY);
  const e = log.filter((x) => x.t >= from && x.t <= now).sort((a, b) => a.t - b.t);
  const sw = waist.filter((w) => new Date(w.date + 'T12:00:00').getTime() >= from);
  const waistCm = sw.length >= 2 ? r1(sw[sw.length - 1].v - sw[0].v) : null;
  const base = { doneKg: 0, perMonth: 0, neededPerMonth, newDate: null, waistCm };
  if (e.length < 2 || e[e.length - 1].t - e[0].t < 14 * DAY) {
    return { ...base, state: 'need-data', line: 'Weigh in a few times so we can see your pace. Two weigh-ins two weeks apart is enough.' };
  }
  const span = (e[e.length - 1].t - e[0].t) / DAY;
  const change = e[e.length - 1].kg - e[0].kg;
  const toward = card.direction === 'gain' ? change : -change;
  const perMonth = r1((toward / span) * MONTH);
  const doneKg = Math.max(0, r1(toward));
  const state = paceVerdict(neededPerMonth, Math.max(0, perMonth));
  let newDate: string | null = null;
  if (state === 'behind') {
    const days = projectedDays(t.sizeKg, doneKg, perMonth);
    if (days != null && days > (left ?? 0)) newDate = ymdOf(now + days * DAY);
  }
  const line = state === 'ahead' ? 'You are ahead of what your date needs.' : state === 'on-track' ? 'You are on track for your date.' : newDate ? 'You are a little behind. A later date fits your real pace.' : 'You are behind your date.';
  return { state, doneKg, perMonth, neededPerMonth, newDate, waistCm, line };
}
