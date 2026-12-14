// Pure streak and check-in state changes. No notifications and no storage, so they can be tested alone.
// `alarm.ts` schedules the next alarm and then calls these with the result.

import { kindOf } from './kinds';
import { addEntry } from './progressCore';
import type { State } from './store';

/** The next-alarm fields that `scheduleAlarm` returns. */
export type Next = Partial<State>;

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

/** Skipping (or missing the day) resets the streak and logs the day as skipped. */
export function skipState(s: State, next: Next, now: number): Partial<State> {
  return { ...next, streak: 0, history: addEntry(s.history, s.alarmAt ?? now, 'skipped', now, { kind: kindOf(s) }) };
}

/** Injured, sick or travelling: the streak is kept and the day is logged as excused with the reason. */
export function excuseState(s: State, next: Next, now: number, why: string): Partial<State> {
  return { ...next, history: addEntry(s.history, s.alarmAt ?? now, 'excused', now, { kind: kindOf(s), note: why }) };
}

/** Hides the cleared screen. The next alarm is already scheduled. */
export function closeState(): Partial<State> {
  return { checkedInAt: null };
}
