// Is a target size by a date realistic? Pure. Numbers and sources: claude/irritator-plan-engine-v4-requirements.md
export type Direction = 'gain' | 'loss' | 'recomp' | 'hold';
export type Sex = 'male' | 'female' | null;
export type Level = 'new' | 'some' | 'experienced';
export type Status = 'comfortable' | 'on-track' | 'stretch' | 'too-fast' | 'open' | 'blocked';

export type FeasInput = {
  direction: Direction;
  /** Muscle to add, or fat to lose, in kg. */
  sizeKg: number;
  /** Days until the date the person wants. Null or 0 means no deadline. */
  days: number | null;
  weightKg: number;
  sex: Sex;
  level: Level;
  /** Under 18, eating-disorder answer, pregnancy or another reason to give no pace numbers. */
  blocked?: boolean;
};

export type Feas = {
  status: Status;
  /** kg a month the date needs. */
  needed: number;
  /** kg a month at a normal pace, and at the most that is sensible. */
  typical: number;
  best: number;
  /** Months at a normal pace, and at the best pace. */
  typicalMonths: number;
  earliestMonths: number;
  /** Stretch on a muscle target: Push harder (more sets) is what closes the gap. */
  pushHelps: boolean;
};

const MONTH = 30.44;
// Muscle gain, % of body weight a month: [typical, best].
const GAIN_MEN: Record<Level, [number, number]> = { new: [1.25, 1.5], some: [0.75, 1.0], experienced: [0.375, 0.5] };
const GAIN_WOMEN: Record<Level, [number, number]> = { new: [0.625, 0.75], some: [0.375, 0.5], experienced: [0.25, 0.3] };
// Fat loss, % of body weight a week: [typical, best].
const LOSS: [number, number] = [0.75, 1.0];
const WEEKS_PER_MONTH = MONTH / 7;

export function rates(i: Pick<FeasInput, 'direction' | 'weightKg' | 'sex' | 'level'>): { typical: number; best: number } {
  const w = i.weightKg;
  if (i.direction === 'loss') return { typical: ((LOSS[0] / 100) * w) * WEEKS_PER_MONTH, best: ((LOSS[1] / 100) * w) * WEEKS_PER_MONTH };
  const m = GAIN_MEN[i.level], f = GAIN_WOMEN[i.level];
  const pick = (k: 0 | 1) => (i.sex === 'male' ? m[k] : i.sex === 'female' ? f[k] : (m[k] + f[k]) / 2);
  return { typical: (pick(0) / 100) * w, best: (pick(1) / 100) * w };
}

const round1 = (x: number) => Math.round(x * 10) / 10;
/** Round a number of months up to the next half month, so the earliest date is never optimistic. */
const upHalf = (x: number) => Math.ceil(x * 2 - 1e-9) / 2;

export function feasibility(i: FeasInput): Feas {
  const { typical, best } = rates(i);
  const base: Feas = { status: 'open', needed: 0, typical, best, typicalMonths: 0, earliestMonths: 0, pushHelps: false };
  if (i.blocked) return { ...base, status: 'blocked' };
  if (i.direction === 'recomp' || i.direction === 'hold' || !(i.sizeKg > 0)) return base;
  const typicalMonths = round1(i.sizeKg / typical);
  const earliestMonths = upHalf(i.sizeKg / best);
  const withMonths = { ...base, typicalMonths, earliestMonths };
  if (!i.days || i.days <= 0) return withMonths;
  const needed = i.sizeKg / (i.days / MONTH);
  const ratio = needed / typical;
  const status: Status = ratio <= 0.7 ? 'comfortable' : ratio <= 1 ? 'on-track' : needed <= best + 1e-9 ? 'stretch' : 'too-fast';
  return { ...withMonths, status, needed, pushHelps: status === 'stretch' && i.direction === 'gain' };
}

/** Plain words for each status. */
export const STATUS_WORD: Record<Status, string> = {
  comfortable: 'Comfortable',
  'on-track': 'On track',
  stretch: 'Stretch, but possible',
  'too-fast': 'Not realistic',
  open: 'No deadline',
  blocked: 'No pace shown',
};

/** Where you are heading, from the logs: kg a month actually gained or lost, and when that finishes. */
export function projectedDays(sizeKg: number, doneKg: number, perMonth: number): number | null {
  const left = sizeKg - doneKg;
  if (left <= 0) return 0;
  if (!(perMonth > 0.01)) return null;
  return Math.round((left / perMonth) * MONTH);
}

/** Status of a pace compared with what the date needs: ahead, on track, or behind. */
export function paceVerdict(needed: number, actual: number): 'ahead' | 'on-track' | 'behind' {
  if (actual >= needed * 1.1) return 'ahead';
  if (actual >= needed * 0.85) return 'on-track';
  return 'behind';
}
