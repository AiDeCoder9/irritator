import assert from 'node:assert/strict';
import { rampLines, weekInfo } from '../src/bbCore';
import { defaultInput, groupOf, makePlan, noTune, type PlanInput } from '../src/planCore';
import { weekOf, type PlanCtx } from '../src/planEngine';

// Week labels: reps left fall through the block, then an easy week.
assert.equal(weekInfo(1, false).rir, 3);
assert.equal(weekInfo(2, false).rir, 2);
assert.equal(weekInfo(3, false).rir, 1);
assert.equal(weekInfo(4, false).label, 'Easy week');
assert.equal(weekInfo(2, true).rir, null);

// Ramp: week 2 adds a set to the first exercise of each muscle, week 3 to the first two. Holds, abs and non-set doses stay.
const lines = [
  { name: 'Bench press', dose: '3 × 8–12' }, { name: 'Incline dumbbell press', dose: '3 × 8–12' }, { name: 'Pec deck', dose: '3 × 10–15' },
  { name: 'Plank', dose: '3 × 30–45 seconds' }, { name: 'Crunch', dose: '3 × 10–15' }, { name: 'Brisk walk or bike to finish', dose: '10 minutes' },
];
const sets = (ls: { dose: string }[]) => ls.map((l) => l.dose.split(' ')[0]);
assert.deepEqual(sets(rampLines(lines, groupOf, 1)), ['3', '3', '3', '3', '3', '10']);
assert.deepEqual(sets(rampLines(lines, groupOf, 2)), ['4', '3', '3', '3', '3', '10']);
assert.deepEqual(sets(rampLines(lines, groupOf, 3)), ['4', '4', '3', '3', '3', '10']);
assert.deepEqual(sets(rampLines(lines, groupOf, 4)), ['3', '3', '3', '3', '3', '10']);
assert.equal(rampLines([{ name: 'Bench press', dose: '5 × 5' }], groupOf, 2)[0].dose, '5 × 5', 'never past five sets');

// In a real plan: the same week, with and without the mode.
const MON = new Date(2026, 11, 7, 12).getTime();
const W = weekOf(MON);
const base: PlanInput = { ...defaultInput, goal: 'build', experience: 'some', trainDays: [1, 2, 4, 5], equipment: 'gym', minutes: 75, style: 'size', split: 'bodypart' };
const ctx = (w: number): PlanCtx => ({ now: MON + (w - 1) * 7 * 86_400_000, weekly: null, stall: {}, dropped: [], keep: [] });
const tune = { ...noTune, blockStartWeek: W };
const total = (p: ReturnType<typeof makePlan>) => p.days.flatMap((d) => d.lines).reduce((a, l) => a + (/^\d+ ×/.test(l.dose) && !/second/.test(l.dose) ? Number(l.dose.split(' ')[0]) : 0), 0);
const bb: PlanInput = { ...base, sport: { id: 'bodybuilding' } };
const b = [1, 2, 3].map((w) => total(makePlan(bb, tune, ctx(w))));
// Turning the mode on can add machine and barbell choices, so compare weeks of the same mode with each other.
assert.ok(b[1] > b[0] && b[2] > b[1], `ramp: ${b}`);
assert.ok(makePlan(bb, tune, ctx(2)).why.some((x) => x.startsWith('Bodybuilding:')));
assert.ok(!makePlan(base, tune, ctx(2)).why.some((x) => x.startsWith('Bodybuilding:')));

// Easy week: no ramp, and fewer sets than a normal week.
const easyAt = (w: number) => ({ ...tune, deloadWeek: weekOf(ctx(w).now) });
assert.ok(total(makePlan(bb, easyAt(2), ctx(2))) < b[0]);

// Gentle plans skip the ramp: weeks 2 and 3 have the same number of sets.
for (const gentle of [{ experience: 'new' as const }, { minor: true }, { heart: true }]) {
  const gi: PlanInput = { ...base, ...gentle, sport: { id: 'bodybuilding' } };
  assert.equal(total(makePlan(gi, tune, ctx(2))), total(makePlan(gi, tune, ctx(3))), JSON.stringify(gentle));
}

console.log('bbCore ok');
