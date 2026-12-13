/** Which part of the day matters now. Pure logic, no storage and no React. Today lights that card and moves it to the top. */
export type Focus = 'alarm' | 'gym' | 'done' | 'food' | 'sleep' | 'none';

const MIN = 60_000;
/** How long the recap stays the main card after a workout is logged. */
export const DONE_HOURS = 3;
/** A meal card lights from 15 minutes before a meal time until 75 minutes after, unless the day's food is already eaten. */
export const MEAL_BEFORE_MIN = 15;
export const MEAL_AFTER_MIN = 75;
/** The alarm is the main card in the 3 hours before it rings. */
export const ALARM_HOURS = 3;
/** The sleep card lights an hour before bedtime. */
export const BED_BEFORE_MIN = 60;

export type Input = {
  now: number;
  /** Next alarm, epoch ms, or null when it is off. */
  alarmAt: number | null;
  /** At the gym right now with the workout not logged yet. */
  atGym: boolean;
  /** When today's workout was logged, or null. */
  loggedAt: number | null;
  /** A workout from the plan is waiting for today. */
  workoutWaiting: boolean;
  /** Meal reminder times, in minutes after midnight. Empty when meal times are off. */
  mealTimes: number[];
  mealsOn: boolean;
  eatenKcal: number;
  targetKcal: number;
  /** When to be in bed and when the alarm rings, epoch ms, or null. */
  bedAt: number | null;
  wakeAt: number | null;
};

const minutesOf = (ts: number) => { const d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); };

export function mealNow(now: number, times: number[]): boolean {
  const m = minutesOf(now);
  return times.some((t) => m >= t - MEAL_BEFORE_MIN && m <= t + MEAL_AFTER_MIN);
}

export function focusOf(i: Input): Focus {
  if (i.atGym) return 'gym';
  if (i.loggedAt != null && i.now >= i.loggedAt && i.now - i.loggedAt < DONE_HOURS * 60 * MIN) return 'done';
  if (i.bedAt != null && i.wakeAt != null && i.now >= i.bedAt - BED_BEFORE_MIN * MIN && i.now < i.wakeAt) return 'sleep';
  if (i.mealsOn && i.targetKcal > 0 && i.eatenKcal < i.targetKcal && mealNow(i.now, i.mealTimes)) return 'food';
  if (i.alarmAt != null && i.alarmAt > i.now && i.alarmAt - i.now <= ALARM_HOURS * 60 * MIN) return 'alarm';
  if (i.workoutWaiting) return 'gym';
  return i.alarmAt != null ? 'alarm' : 'none';
}

export type Id = 'alarm' | 'form' | 'place' | 'workout' | 'challenge' | 'sleep' | 'safety' | 'food' | 'water';
const BASE: Id[] = ['alarm', 'form', 'place', 'workout', 'challenge', 'sleep', 'safety', 'food', 'water'];
const FIRST: Record<Focus, Id[]> = { alarm: ['alarm'], gym: ['workout', 'place'], done: ['workout'], food: ['food'], sleep: ['sleep'], none: [] };

/** The cards in the order to draw them: the focused one first, then the rest in their usual order. Nothing is dropped. */
export function orderFor(f: Focus): Id[] {
  const first = FIRST[f];
  return [...first, ...BASE.filter((x) => !first.includes(x))];
}
/** The alarm card is full size only when it is the main card or nothing else is. */
export const alarmFull = (f: Focus): boolean => f === 'alarm' || f === 'none';

/** One ring: 0 to 100. */
export const pctOf = (done: number, total: number): number => (total > 0 ? Math.max(0, Math.min(100, (done / total) * 100)) : 0);
