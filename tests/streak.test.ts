import assert from 'node:assert/strict';
import { checkInState, closeState, excuseState, missedAlarms, missState, needsGym, skipState } from '../src/alarmCore';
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

// skip with a reason: the reason is saved as the note (trimmed); no reason, no note.
r = skipState(st(), next, now, '  too tired  ');
assert.equal(r.history![0].note, 'too tired');
assert.equal('note' in skipState(st(), next, now).history![0], false);
assert.equal('note' in skipState(st(), next, now, '   ').history![0], false);

// closeToday: hides the cleared screen but keeps checkedInAt, so the Log button (which reads checkedInAt) still shows.
const cleared = st({ alarmAt: NEXT, checkedInAt: ALARM + 60 * MIN });
assert.equal(phaseOf(cleared, ALARM + 90 * MIN), 'cleared');
const closePatch = closeState(ALARM + 100 * MIN);
assert.equal('checkedInAt' in closePatch, false);
const closed = st({ alarmAt: NEXT, checkedInAt: ALARM + 60 * MIN, ...closePatch });
assert.equal(phaseOf(closed, ALARM + 110 * MIN), 'waiting');
assert.equal(closed.checkedInAt, ALARM + 60 * MIN);
// A later check-in shows the cleared screen again.
assert.equal(phaseOf({ ...closed, checkedInAt: ALARM + 120 * MIN }, ALARM + 121 * MIN), 'cleared');

// Missed days. The app was closed: the alarm at ALARM (Mon 14 Dec) never got an answer.
const day = (d: number) => new Date(2026, 11, d, 5, 0, 0, 0).getTime();
assert.deepEqual(missedAlarms(st(), ALARM + MIN), []);                       // not missed yet
assert.deepEqual(missedAlarms(st(), ALARM + MISSED_AFTER_MIN * MIN + 1), [ALARM]);     // one day, window just passed
// Closed across three alarm days: opened on Thu 17 Dec at 06:00. Mon, Tue and Wed are missed. Thursday's alarm rang an hour ago: still today.
assert.deepEqual(missedAlarms(st(), day(17) + 60 * MIN), [day(14), day(15), day(16)]);
// Thursday's window has passed too: it counts.
assert.deepEqual(missedAlarms(st(), day(17) + (MISSED_AFTER_MIN + 1) * MIN), [day(14), day(15), day(16), day(17)]);
// Only alarm days count: no alarm on Tuesday and Wednesday.
const mwDays = [true, true, false, false, true, true, true]; // Sun, Mon, (Tue, Wed off), Thu, Fri, Sat
assert.deepEqual(missedAlarms(st({ days: mwDays }), day(18) + 60 * MIN), [day(14), day(17)]);
r = missState(st(), next, day(17) + 60 * MIN);
assert.equal(r.streak, 0);
assert.equal(r.alarmAt, NEXT);
assert.deepEqual(r.history!.map((e) => [e.date, e.result]), [['2026-12-14', 'missed'], ['2026-12-15', 'missed'], ['2026-12-16', 'missed']]);
assert.equal(r.history![0].kind, 'gym');
// A day that already has an entry is left alone (an excused day stays excused).
const prior = [{ date: '2026-12-15', result: 'excused' as const, at: 1, note: 'sick' }];
r = missState(st({ history: prior }), next, day(17) + 60 * MIN);
assert.deepEqual(r.history!.map((e) => [e.date, e.result]), [['2026-12-14', 'missed'], ['2026-12-15', 'excused'], ['2026-12-16', 'missed']]);
// Kind follows the weekday: Tuesday is a run day.
const mixed = st({ kinds: ['gym', 'gym', 'run', 'gym', 'gym', 'gym', 'gym'] as never });
assert.deepEqual(missState(mixed, next, day(17) + 60 * MIN).history!.map((e) => e.kind), ['gym', 'run', 'gym']);
// A missed day is not "done", so it does not count toward anything that reads done.
assert.equal(r.history!.filter((e) => e.result === 'done').length, 0);

// needsGym: only on a gym day with the location check on and no gym saved.
assert.equal(needsGym(st({ verifyLocation: true, gyms: [] } as never)), true);
assert.equal(needsGym(st({ verifyLocation: false, gyms: [] } as never)), false);
assert.equal(needsGym(st({ verifyLocation: true, gyms: [{ id: 'g1' }] } as never)), false);
assert.equal(needsGym(st({ verifyLocation: true, gyms: [], kinds: ['run', 'run', 'run', 'run', 'run', 'run', 'run'] } as never)), false);

console.log('streak ok');
