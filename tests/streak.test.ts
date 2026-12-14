import assert from 'node:assert/strict';
import { checkInState, closeState, excuseState, skipState } from '../src/alarmCore';
import { isMissed, MISSED_AFTER_MIN, phaseOf } from '../src/phase';
import type { State } from '../src/store';

const MIN = 60_000;
// A Monday, 05:00 local time. Fixed so the tests do not depend on today's date.
const ALARM = new Date(2026, 11, 14, 5, 0, 0, 0).getTime();
const NEXT = new Date(2026, 11, 15, 5, 0, 0, 0).getTime();

const base = {
  alarmHour: 5, alarmMinute: 0, dayTimes: [null, null, null, null, null, null, null],
  days: [true, true, true, true, true, true, true], kinds: ['gym', 'gym', 'gym', 'gym', 'gym', 'gym', 'gym'],
  countdownMin: 30, snoozeMin: 5, reason: '', streak: 4, bestStreak: 6,
  alarmAt: ALARM, dismissedAt: null, checkedInAt: null, leftHomeAt: null, verify: null, history: [],
} as unknown as State;
const st = (over: Partial<State> = {}): State => ({ ...base, ...over });
const next = { alarmAt: NEXT, dismissedAt: null, checkedInAt: null, leftHomeAt: null, verify: null } as Partial<State>;

// phaseOf: the app is a function of the saved state and the clock.
assert.equal(phaseOf(st({ alarmAt: null }), ALARM), 'idle');
assert.equal(phaseOf(st(), ALARM - MIN), 'waiting');
assert.equal(phaseOf(st(), ALARM + MIN), 'ringing');
assert.equal(phaseOf(st({ dismissedAt: ALARM + MIN }), ALARM + 2 * MIN), 'countdown');
assert.equal(phaseOf(st({ dismissedAt: ALARM + MIN }), ALARM + 40 * MIN), 'late');
assert.equal(phaseOf(st({ dismissedAt: ALARM + MIN }), ALARM + 600 * MIN), 'takeover');
assert.equal(phaseOf(st({ dismissedAt: ALARM + MIN, leftHomeAt: ALARM + 5 * MIN }), ALARM + 10 * MIN), 'onway');
// An old dismissal (before this alarm rang) does not count.
assert.equal(phaseOf(st({ dismissedAt: ALARM - 600 * MIN }), ALARM + MIN), 'ringing');
// Checked in today, next alarm is tomorrow: the cleared screen shows.
assert.equal(phaseOf(st({ alarmAt: NEXT, checkedInAt: ALARM + 60 * MIN }), ALARM + 90 * MIN), 'cleared');

// isMissed: nothing before the alarm, then only after the window past the base time.
assert.equal(isMissed(st(), ALARM - MIN), false);
assert.equal(isMissed(st({ alarmAt: null }), ALARM), false);
assert.equal(isMissed(st(), ALARM + MISSED_AFTER_MIN * MIN), false);
assert.equal(isMissed(st(), ALARM + MISSED_AFTER_MIN * MIN + 1), true);
const dismissed = st({ dismissedAt: ALARM + 10 * MIN }); // leave-by is 30 min later
assert.equal(isMissed(dismissed, ALARM + 40 * MIN + MISSED_AFTER_MIN * MIN), false);
assert.equal(isMissed(dismissed, ALARM + 40 * MIN + MISSED_AFTER_MIN * MIN + 1), true);
// Leaving home moves the base time, so the window starts from then.
const left = st({ dismissedAt: ALARM + 10 * MIN, leftHomeAt: ALARM + 20 * MIN });
assert.equal(isMissed(left, ALARM + 20 * MIN + MISSED_AFTER_MIN * MIN), false);
assert.equal(isMissed(left, ALARM + 20 * MIN + MISSED_AFTER_MIN * MIN + 1), true);

// checkIn: streak up, best streak follows, day logged as done, note kept.
const now = ALARM + 90 * MIN;
let r = checkInState(st(), next, now, 'felt good');
assert.equal(r.streak, 5);
assert.equal(r.bestStreak, 6);
assert.equal(r.checkedInAt, now);
assert.equal(r.alarmAt, NEXT);
assert.equal(r.history!.length, 1);
assert.equal(r.history![0].result, 'done');
assert.equal(r.history![0].date, '2026-12-14');
assert.equal(r.history![0].note, 'felt good');
assert.equal(checkInState(st({ streak: 6 }), next, now).bestStreak, 7);
assert.equal('note' in checkInState(st(), next, now).history![0], false);

// skip: streak resets, best streak stays, day logged as skipped.
r = skipState(st(), next, now);
assert.equal(r.streak, 0);
assert.equal(r.bestStreak, undefined);
assert.equal(r.history![0].result, 'skipped');
assert.equal(r.alarmAt, NEXT);

// excuse: streak kept (not in the result), day logged as excused with the reason.
r = excuseState(st(), next, now, 'sick');
assert.equal('streak' in r, false);
assert.equal(r.history![0].result, 'excused');
assert.equal(r.history![0].note, 'sick');

// Run days are logged as runs.
const runDay = st({ kinds: ['run', 'run', 'run', 'run', 'run', 'run', 'run'] as never });
assert.equal(checkInState(runDay, next, now).history![0].kind, 'run');

// closeToday: hides the cleared screen by clearing checkedInAt. (Known issue: this is also what the Log button reads.)
assert.deepEqual(closeState(), { checkedInAt: null });
const closed = st({ alarmAt: NEXT, checkedInAt: null });
assert.equal(phaseOf(closed, ALARM + 90 * MIN), 'waiting');

console.log('streak ok');
