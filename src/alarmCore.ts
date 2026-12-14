// Pure streak and check-in state changes. No notifications and no storage, so they can be tested alone.
// `alarm.ts` schedules the next alarm and then calls these with the result.

import { kindOf } from './kinds';
import { isMissed, MISSED_AFTER_MIN, nextOccurrenceBy, timeOnDay } from './phase';
import { addEntry, ymd } from './progressCore';
import type { State } from './store';

/** The next-alarm fields that `scheduleAlarm` returns. */
export type Next = Partial<State>;

/** A gym day with the location check on but no gym saved: there is nowhere to check the distance to. */
export const needsGym = (s: State): boolean => kindOf(s) === 'gym' && s.verifyLocation && s.gyms.length === 0;

/** Checked in at the gym (or on the run): the streak goes up and the day is logged as done. */
export function checkInState(s: State, next: Next, now: number, note?: string): Partial<State> {
  const streak = s.streak + 1;
  return {
    ...next,
    checkedInAt: now,
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    history: addEntry(s.history, s.alarmAt ?? now, 'done', now, { kind: kindOf(s), ...(note ? { note } : {}) }),
  };
}

/** Skipping on purpose resets the streak and logs the day as skipped, with the reason you typed. */
export function skipState(s: State, next: Next, now: number, why?: string): Partial<State> {
  const note = why?.trim();
  return { ...next, streak: 0, history: addEntry(s.history, s.alarmAt ?? now, 'skipped', now, { kind: kindOf(s), ...(note ? { note } : {}) }) };
}

const MIN = 60_000;

/**
 * Every alarm day that was missed completely, oldest first: the current alarm if its window has passed,
 * then each later alarm day whose window has also passed (the app was closed across them).
 * An alarm that rang less than the window ago is not included: it is still today.
 */
export function missedAlarms(s: State, now: number): number[] {
  if (s.alarmAt == null || !isMissed(s, now)) return [];
  const out = [s.alarmAt];
  let t = s.alarmAt;
  for (let i = 0; i < 366; i++) {
    const n = nextOccurrenceBy((d) => timeOnDay(s, d), s.days, t);
    if (n + MISSED_AFTER_MIN * MIN >= now) break;
    out.push(n);
    t = n;
  }
  return out;
}

/** A day that passed with no check-in and no skip: logged as missed, once per day, and the streak resets. Days that already have an entry are left alone. */
export function missState(s: State, next: Next, now: number): Partial<State> {
  let history = s.history;
  for (const t of missedAlarms(s, now)) {
    if (history.some((e) => e.date === ymd(t))) continue;
    history = addEntry(history, t, 'missed', now, { kind: kindOf(s, t) });
  }
  return { ...next, streak: 0, history };
}

/** Injured, sick or travelling: the streak is kept and the day is logged as excused with the reason. */
export function excuseState(s: State, next: Next, now: number, why: string): Partial<State> {
  return { ...next, history: addEntry(s.history, s.alarmAt ?? now, 'excused', now, { kind: kindOf(s), note: why }) };
}

/** Hides the cleared screen. The next alarm is already scheduled. The check-in time stays, so Today still knows you went. */
export function closeState(now: number): Partial<State> {
  return { clearedClosedAt: now };
}
