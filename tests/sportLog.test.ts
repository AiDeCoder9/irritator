import assert from 'node:assert/strict';
import { addEntry, emptyLog, entriesOn, normalizeLog, removeEntry, type CombatEntry, type SportEntry } from '../src/sportLogCore';
import { loadOf, loadTrend, weekStart, weeklyLoad } from '../src/loadCore';

const run = (id: string, date: string, over: Partial<CombatEntry> = {}): CombatEntry => ({ id, date, at: 1, minutes: 30, src: 'manual', t: 'combat', type: 'class', rounds: 5, ...over });
let log = emptyLog();
log = addEntry(log, run('a', '2026-12-14'));
log = addEntry(log, run('b', '2026-12-14', { at: 2 }));
assert.equal(entriesOn(log, '2026-12-14').length, 2); // several a day
log = addEntry(log, run('a', '2026-12-14', { rounds: 6 })); // same id replaces
assert.equal(log.entries.length, 2);
assert.equal((log.entries.find((e) => e.id === 'a') as CombatEntry).rounds, 6);
assert.equal(removeEntry(log, 'a').entries.length, 1);

// Bad data is dropped or cleaned
const bad = normalizeLog({ entries: [run('x', '2026-12-01'), { id: 'y', date: 'nope', minutes: 5, t: 'combat' }, { id: 'x', date: '2026-12-02', minutes: 5, t: 'combat' }, { id: 'old', date: '2026-12-02', minutes: 5, t: 'run', km: 1, sec: 1 }, 5, null, { id: 'z', date: '2026-12-03', minutes: 10, t: 'combat', type: 'weird', rpe: 99, tags: ['a', 3] }] });
assert.equal(bad.entries.length, 2);
const z = bad.entries.find((e) => e.id === 'z') as SportEntry & { t: 'combat' };
assert.equal(z.type, 'class');
assert.equal(z.rpe, undefined);
assert.deepEqual(z.tags, ['a']);
assert.equal(normalizeLog('junk').entries.length, 0);

// Session RPE load
assert.equal(loadOf({ minutes: 60, rpe: 7 }), 420);
assert.equal(loadOf({ minutes: 60 }), 300);
assert.equal(weekStart('2026-12-20'), '2026-12-14'); // Sunday belongs to the week of Monday the 14th
assert.equal(weekStart('2026-12-14'), '2026-12-14');
const es: SportEntry[] = [run('1', '2026-12-14', { rpe: 5 }), run('2', '2026-12-19', { rpe: 5 }), run('3', '2026-12-07', { rpe: 5 })];
const w = weeklyLoad(es, '2026-12-19', 3);
assert.equal(w.length, 3);
assert.equal(w[2].load, 300);
assert.equal(w[2].n, 2);
assert.equal(w[1].load, 150);
assert.equal(w[0].load, 0);
const t = loadTrend(es, '2026-12-19');
assert.equal(t.thisWeek, 300);
assert.equal(t.avg4, Math.round(150 / 4));
console.log('sportLog ok');
