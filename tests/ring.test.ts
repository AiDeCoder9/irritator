import { reRingTimes, nextRing, ringsSoFar, cleanSnooze, MAX_RINGS } from '../src/ringCore';
import assert from 'node:assert/strict';
const M = 60_000, A = 1_000_000_000;
assert.deepEqual(reRingTimes(A, 5).slice(0, 3), [A + 5 * M, A + 10 * M, A + 15 * M]);
assert.equal(reRingTimes(A, 5).length, 36);                       // 180 / 5
assert.equal(reRingTimes(A, 1).length, MAX_RINGS);                // capped at 60
assert.equal(reRingTimes(A, 15).length, 12);
assert.deepEqual(reRingTimes(A, 10, A + 25 * M).slice(0, 2), [A + 30 * M, A + 40 * M]); // only future rings
assert.equal(nextRing(A, 5, A - 1), A + 5 * M);
assert.equal(nextRing(A, 5, A + 7 * M), A + 10 * M);
assert.equal(nextRing(A, 5, A + 181 * M), null);
assert.equal(ringsSoFar(A, 5, A - 1), 0); assert.equal(ringsSoFar(A, 5, A), 1); assert.equal(ringsSoFar(A, 5, A + 12 * M), 3);
assert.equal(cleanSnooze(undefined), 5); assert.equal(cleanSnooze(0), 5); assert.equal(cleanSnooze(99), 5); assert.equal(cleanSnooze(10), 10); assert.equal(cleanSnooze(2.4), 2);
console.log('ring tests pass');
