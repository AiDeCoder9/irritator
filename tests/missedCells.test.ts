import assert from 'node:assert/strict';
import { addEntry, lastDays, statsOf } from '../src/progressCore';
import { adherence } from '../src/planCore';

const NOW = new Date(2026, 11, 17, 12).getTime();
const at = (d: number) => new Date(2026, 11, d, 5).getTime();
const days = [true, true, true, true, true, true, true];

let h = addEntry([], at(14), 'done', NOW);
h = addEntry(h, at(15), 'missed', NOW, { kind: 'gym' });
h = addEntry(h, at(16), 'skipped', NOW, { kind: 'gym', note: 'tired' });

// The calendar shows a missed day as missed, apart from a skipped day.
const cells = lastDays(h, days, NOW, 4);
assert.deepEqual(cells.map((c) => c.state), ['done', 'missed', 'skipped', 'today']);

// A missed day is a scheduled day you did not go: it counts against consistency, like a skip.
const st = statsOf(h, days, 0, 0, NOW);
assert.equal(st.consistency, Math.round((1 / 3) * 100));

// Plan adherence counts missed like skipped.
const a = adherence(cells);
assert.equal(a.done, 1);
assert.equal(a.missed, 2);

console.log('missedCells ok');
