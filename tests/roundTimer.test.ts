import assert from 'node:assert/strict';
import { bellTimes, clean, elapsedOf, finished, idle, pause, PRESETS, schedule, start, totalSec, whereAt } from '../src/roundTimerCore';

const ph = schedule({ workSec: 180, restSec: 60, rounds: 3 });
assert.deepEqual(ph.map((p) => p.kind), ['ready', 'work', 'rest', 'work', 'rest', 'work']); // no rest after the last round
assert.equal(totalSec(ph), 10 + 180 * 3 + 60 * 2);
assert.equal(schedule({ workSec: 60, restSec: 0, rounds: 4 }).length, 5); // EMOM: no rest phases
for (const p of PRESETS) assert.deepEqual(clean(p), { workSec: p.workSec, restSec: p.restSec, rounds: p.rounds });
assert.deepEqual(clean({ workSec: 1, restSec: -5, rounds: 99 }), { workSec: 10, restSec: 0, rounds: 30 });

assert.equal(whereAt(ph, 0).phase.kind, 'ready');
assert.equal(whereAt(ph, 0).left, 10);
let w = whereAt(ph, 10);
assert.equal(w.phase.kind, 'work');
assert.equal(w.phase.round, 1);
assert.equal(w.left, 180);
w = whereAt(ph, 10 + 180 + 30);
assert.equal(w.phase.kind, 'rest');
assert.equal(w.left, 30);
assert.equal(whereAt(ph, totalSec(ph)).done, true);
assert.equal(whereAt(ph, 99999).done, true);
const bells = bellTimes(ph);
assert.equal(bells[0], 10);
assert.equal(bells[bells.length - 1], totalSec(ph));

// The clock survives a pause
let c = start(idle(), 1000);
c = pause(c, 6000);
assert.equal(elapsedOf(c, 99999), 5);
c = start(c, 10000);
assert.equal(elapsedOf(c, 13000), 8);

// Rounds counted only when fully done
assert.equal(finished(ph, 5).rounds, 0);
assert.equal(finished(ph, 10 + 180).rounds, 1);
assert.equal(finished(ph, 10 + 180 + 60 + 100).rounds, 1);
assert.equal(finished(ph, totalSec(ph)).rounds, 3);
console.log('roundTimer ok');
