import assert from 'node:assert/strict';
import { fmtPace, fmtTime, longestRecent, nextRunHint, paceGuide, paceOf, parseKm, parseTime, riegel, shoeKm, spikeCheck, weeklyKm } from '../src/runCore';
import type { RunEntry } from '../src/sportLogCore';

const r = (id: string, date: string, km: number, over: Partial<RunEntry> = {}): RunEntry => ({ id, date, at: 1, minutes: 30, src: 'manual', t: 'run', type: 'easy', km, sec: km * 360, ...over });
const now = new Date('2026-12-19T12:00:00').getTime();

assert.equal(fmtPace(312), '5:12');
assert.equal(fmtPace(null), '—');
assert.equal(fmtTime(1880), '31:20');
assert.equal(fmtTime(3930), '1:05:30');
assert.equal(parseTime('31'), 1860);
assert.equal(parseTime('31:20'), 1880);
assert.equal(parseTime('1:05:30'), 3930);
assert.equal(parseTime('31:75'), null);
assert.equal(parseTime('abc'), null);
assert.equal(parseTime('0'), null);
assert.equal(parseKm('5,2'), 5.2);
assert.equal(parseKm('0'), null);
assert.equal(parseKm('900'), null);
assert.equal(paceOf(5, 1500), 300);
assert.equal(paceOf(0, 100), null);

// Riegel: a longer distance takes more than proportionally longer
assert.ok(riegel(1500, 5, 10) > 3000 && riegel(1500, 5, 10) < 3300);
const g = paceGuide(5, 1500)!;
assert.ok(g.easy > g.tempo && g.tempo > g.interval);
assert.equal(paceGuide(0.5, 100), null);

// Spike guard: longest run in the last 30 days, plus 10 percent
const es = [r('a', '2026-12-10', 8), r('b', '2026-12-15', 5), r('c', '2026-10-01', 20)];
assert.equal(longestRecent(es, now), 8);
assert.equal(spikeCheck(8.8, es, now).ok, true);
assert.equal(spikeCheck(9.5, es, now).ok, false);
assert.equal(spikeCheck(3, [], now).ok, true);
assert.equal(spikeCheck(5, [], now).ok, false);

const w = weeklyKm(es, '2026-12-19', 3);
assert.equal(w[2].km, 5);
assert.equal(w[1].km, 8);
assert.equal(w[0].runs, 0);
assert.deepEqual(shoeKm([r('a', '2026-12-10', 8, { shoe: 'Pegasus' }), r('b', '2026-12-11', 4, { shoe: 'Pegasus' }), r('c', '2026-12-12', 3)]), [{ shoe: 'Pegasus', km: 12 }]);

const hint = nextRunHint(es, now);
assert.ok(hint.km != null && hint.km <= 8.8);
assert.equal(nextRunHint([], now).km, null);
console.log('runCore ok');
