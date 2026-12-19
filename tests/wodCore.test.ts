import assert from 'node:assert/strict';
import { BENCHMARKS, benchmarkHistory, better, hasKit, moveByName, MOVES, movesText, parseMoves, parseScore, scoreText } from '../src/wodCore';
import type { WodEntry } from '../src/sportLogCore';

assert.ok(MOVES.length >= 30);
assert.equal(new Set(MOVES.map((m) => m.name)).size, MOVES.length);
for (const b of BENCHMARKS) for (const m of b.moves) assert.ok(moveByName(m.name), `${b.name}: ${m.name} is not in the library`);
for (const m of MOVES) { assert.ok(m.reps[0] > 0 && m.reps[0] <= m.reps[1]); if (m.skill === 'adv') assert.ok(m.scale, `${m.name} needs a scaled version`); }

assert.deepEqual(parseScore('fortime', '12:30'), { kind: 'time', sec: 750 });
assert.deepEqual(parseScore('fortime', '8'), { kind: 'time', sec: 480 });
assert.equal(parseScore('fortime', '12:75'), null);
assert.deepEqual(parseScore('amrap', '5+10'), { kind: 'rounds', rounds: 5, reps: 10 });
assert.deepEqual(parseScore('amrap', '7'), { kind: 'rounds', rounds: 7, reps: 0 });
assert.equal(parseScore('amrap', 'x'), null);
assert.deepEqual(parseScore('emom', '120'), { kind: 'reps', n: 120 });
assert.deepEqual(parseScore('strength', '102,5'), { kind: 'load', kg: 102.5 });
assert.deepEqual(parseScore('amrap', ''), { kind: 'none' });
assert.equal(scoreText({ kind: 'time', sec: 750 }), '12:30');
assert.equal(scoreText({ kind: 'rounds', rounds: 5, reps: 10 }), '5 rounds + 10');

assert.equal(better({ kind: 'time', sec: 600 }, { kind: 'time', sec: 700 }), true);
assert.equal(better({ kind: 'rounds', rounds: 5, reps: 10 }, { kind: 'rounds', rounds: 5, reps: 2 }), true);
assert.equal(better({ kind: 'time', sec: 1 }, { kind: 'reps', n: 1 }), null);

const e = (id: string, date: string, sec: number, rx: boolean): WodEntry => ({ id, date, at: 1, minutes: 10, src: 'manual', t: 'wod', format: 'fortime', moves: [], score: { kind: 'time', sec }, rx, benchmark: 'Fran' });
const h = benchmarkHistory([e('a', '2026-01-01', 400, true), e('b', '2026-02-01', 350, false), e('c', '2026-03-01', 380, true)], 'fran');
assert.equal(h.entries.length, 3);
assert.equal(h.entries[0].id, 'c');
assert.equal(h.best!.id, 'c'); // scaled results never count as the Rx best
assert.equal(hasKit(moveByName('Air squat')!, []), true);
assert.equal(hasKit(moveByName('Thruster')!, []), false);
assert.equal(hasKit(moveByName('Goblet squat')!, ['dumbbell']), true);
assert.ok(movesText([{ name: 'Thruster', reps: 21, kg: 43 }, { name: 'Pull-up', reps: 21, scaled: true }]).includes('(scaled)'));
assert.deepEqual(parseMoves('21 Thruster\nPull-ups x 15, 10 mystery move'), [{ name: 'Thruster', reps: 21 }, { name: 'Pull-up', reps: 15 }, { name: 'mystery move', reps: 10 }]);
assert.deepEqual(parseMoves('  \n'), []);
console.log('wodCore ok');
