import assert from 'node:assert/strict';
import type { State } from '../src/store';
import { shouldAutoCheckIn } from '../src/autoCheckInCore';

const now = Date.now();
const base = { bgLeave: true, autoCheckIn: true, kinds: Array(7).fill('gym'), days: Array(7).fill(true), dayTimes: Array(7).fill(null), alarmHour: 6, alarmMinute: 0, countdownMin: 30, checkedInAt: null, dismissedAt: null, leftHomeAt: null, laterUntil: null, home: null, gyms: [], alarmAt: null } as unknown as State;
assert.equal(shouldAutoCheckIn({ ...base, alarmAt: now + 3_600_000 }, now), false, 'before the alarm');
assert.equal(shouldAutoCheckIn({ ...base, alarmAt: now - 60_000 }, now), true, 'alarm rang');
assert.equal(shouldAutoCheckIn({ ...base, alarmAt: now - 60_000, autoCheckIn: false }, now), false, 'switched off');
assert.equal(shouldAutoCheckIn({ ...base, alarmAt: now - 60_000, bgLeave: false }, now), false, 'no background permission');
assert.equal(shouldAutoCheckIn({ ...base, alarmAt: now + 3_600_000, checkedInAt: now - 1000 }, now), false, 'already done');
console.log('ok');
