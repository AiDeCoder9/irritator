import assert from 'node:assert/strict';
import { askHeadQuestion, hardDays, liftDays, weeklyMat } from '../src/combatCore';
import { clearHead, emptyStore, flagHead, headFlagged, newProfile, normalizeProfile } from '../src/sportCore';
import type { CombatEntry } from '../src/sportLogCore';

const c = (id: string, date: string, minutes: number, over: Partial<CombatEntry> = {}): CombatEntry => ({ id, date, at: 1, minutes, src: 'manual', t: 'combat', type: 'class', ...over });
const w = weeklyMat([c('a', '2026-12-14', 90, { rounds: 6, hard: true }), c('b', '2026-12-16', 60, { rounds: 4 }), c('c', '2026-12-08', 30)], '2026-12-19', 2);
assert.equal(w[1].hours, 2.5);
assert.equal(w[1].rounds, 10);
assert.equal(w[1].hardRounds, 6);
assert.equal(w[0].hours, 0.5);

assert.equal(askHeadQuestion({ type: 'spar' }), true);
assert.equal(askHeadQuestion({ type: 'roll' }), true);
assert.equal(askHeadQuestion({ type: 'bag' }), false);
assert.equal(askHeadQuestion({ type: 'pads', hard: true }), true);

assert.deepEqual(hardDays([1, 3], 'hard'), [1, 3]);
assert.deepEqual(hardDays([1, 3], 'light'), []);
const ld = liftDays([1, 3], 'hard');
assert.ok(!ld.includes(1) && !ld.includes(3));
assert.ok(!ld.includes(2) && !ld.includes(4)); // not the day after a hard day
assert.ok(liftDays([0, 1, 2, 3, 4, 5], 'hard').length >= 1);

// Head guard
let s = emptyStore();
assert.equal(headFlagged(s), false);
s = flagHead(s, 100);
assert.equal(headFlagged(s), true);
s = clearHead(s, 200);
assert.equal(headFlagged(s), false);
s = flagHead(s, 300);
assert.equal(headFlagged(s), true);

// Belts survive a load and bad ones are dropped
const p = normalizeProfile({ ...newProfile('combat', 1), combat: { style: 'bjj', classDays: [1], sparring: 'hard', belts: [{ date: '2026-01-01', rank: 'Blue' }, { date: 'x', rank: 'Bad' }, { date: '2026-02-02', rank: '' }] } })!;
assert.deepEqual(p.combat!.belts, [{ date: '2026-01-01', rank: 'Blue' }]);
console.log('combatCore ok');
