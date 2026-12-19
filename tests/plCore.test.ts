import assert from 'node:assert/strict';
import { e1rmFrom, loadFor, pct } from '../src/rpeCore';
import { linearStep, resolveMethod, setStrengthProvider, strengthSuggest, type Hist, type StrengthMode } from '../src/plCore';
import { emptyWorkouts, snapKg, realKg, suggestFor, type Workouts } from '../src/workoutCore';

// The curve: one rep at effort 10 is a max; more reps or more left in the tank means a lighter share of the max.
assert.ok(Math.abs(pct(1, 10) - 1 / (1 + 1 / 30)) < 1e-9);
assert.ok(pct(5, 8) < pct(3, 8) && pct(3, 8) < pct(3, 9) && pct(3, 9) < pct(3, 10));
assert.ok(pct(1, 10) < 1 && pct(1, 10) > 0.96);
// Maths round trip: the weight for a set gives back the max that made it.
const e = 180;
assert.ok(Math.abs(e1rmFrom(loadFor(e, 5, 8), 5, 8)! - e) < 1e-9);
// Same weight, easier effort means a higher max.
assert.ok(e1rmFrom(100, 5, 7)! > e1rmFrom(100, 5, 9)!);
// Out of range gives nothing.
assert.equal(e1rmFrom(100, 0, 8), null);
assert.equal(e1rmFrom(100, 13, 8), null);
assert.equal(e1rmFrom(100, 5, 4), null);
assert.equal(e1rmFrom(0, 5, 8), null);

assert.equal(resolveMethod('recommended', 'new'), 'linear');
assert.equal(resolveMethod('recommended', 'some'), 'rpe');
assert.equal(resolveMethod('linear', 'experienced'), 'linear');
assert.equal(resolveMethod('wave', 'new'), 'rpe');
assert.equal(linearStep('squat'), 5);
assert.equal(linearStep('bench'), 2.5);

const S = (...sets: [number, number, number?][]): Hist[number]['sets'] => sets.map(([kg, reps, rpe]) => ({ kg, reps, rpe }));
const H = (...days: Hist[number]['sets'][]): Hist => days.map((sets, i) => ({ date: `2026-12-${String(20 - i).padStart(2, '0')}`, sets }));
const lin: StrengthMode = { method: 'linear', level: 'new', minor: false };
const rpe: StrengthMode = { method: 'rpe', level: 'some', minor: false };
const sug = (h: Hist, dose: string, lift: Parameters<typeof strengthSuggest>[2], m: StrengthMode) => strengthSuggest(h, dose, lift, m, snapKg, realKg)!;

// No history, or only bodyweight sets: let the general rule decide.
assert.equal(strengthSuggest([], '3 × 5', 'squat', lin, snapKg, realKg), null);
assert.equal(strengthSuggest(H(S([0, 10])), '3 × 5', 'squat', lin, snapKg, realKg), null);

// Linear: every rep done adds 5 kg to squat and 2.5 kg to bench, on all sets.
let r = sug(H(S([100, 5], [100, 5], [100, 5])), '3 × 5', 'squat', lin);
assert.deepEqual(r.kgs, [105, 105, 105]);
assert.deepEqual(r.reps, [5, 5, 5]);
r = sug(H(S([80, 5], [80, 5], [80, 5])), '3 × 5', 'bench', lin);
assert.deepEqual(r.kgs, [82.5, 82.5, 82.5]);
// Missed reps once: same weight. Twice in a row: 10% off.
r = sug(H(S([100, 5], [100, 4], [100, 3])), '3 × 5', 'squat', lin);
assert.deepEqual(r.kgs, [100, 100, 100]);
r = sug(H(S([100, 5], [100, 4], [100, 3]), S([100, 5], [100, 5], [100, 3])), '3 × 5', 'squat', lin);
assert.deepEqual(r.kgs, [90, 90, 90]);
assert.ok(/10%/.test(r.why));
// A missed session followed by a good one is not a reset.
r = sug(H(S([100, 5], [100, 5], [100, 5]), S([100, 5], [100, 3], [100, 3])), '3 × 5', 'squat', lin);
assert.deepEqual(r.kgs, [105, 105, 105]);

// Effort-based: a top set that felt like the target holds the weight; an easy one goes up; a hard one comes down.
r = sug(H(S([150, 3, 8], [135, 3, 7], [135, 3, 7])), '3 × 3', 'squat', rpe);
assert.equal(r.kgs[0], 150, 'felt like an 8: same');
assert.deepEqual(r.reps, [3, 3, 3]);
assert.equal(r.kgs[1], snapKg(150 * 0.9), 'back-offs drop 10%');
assert.equal(r.kgs[2], r.kgs[1]);
r = sug(H(S([150, 3, 6], [135, 3, 6])), '2 × 3', 'squat', rpe);
assert.ok(r.kgs[0] > 150, 'felt like a 6: heavier');
assert.ok(r.kgs[0] <= 150 * 1.05 + 1.25, 'but squat jumps at most 5%');
r = sug(H(S([80, 3, 6])), '1 × 3', 'bench', rpe);
assert.ok(r.kgs[0] <= 82.5, 'bench jumps at most 2.5%');
r = sug(H(S([150, 3, 10])), '1 × 3', 'squat', rpe);
assert.ok(r.kgs[0] < 150, 'felt like a 10: lighter');
assert.ok(r.kgs[0] >= 135, 'but never more than 10% off in one step');
// No effort logged: counts as the target, so the weight holds.
r = sug(H(S([150, 3])), '1 × 3', 'squat', rpe);
assert.equal(r.kgs[0], 150);
// Average of two sessions smooths a bad day.
const a = sug(H(S([150, 3, 8])), '1 × 3', 'squat', rpe).kgs[0];
const b = sug(H(S([150, 3, 9]), S([150, 3, 8])), '1 × 3', 'squat', rpe).kgs[0];
assert.ok(b <= a);
// Weights are always real ones: 2.5 kg steps from 10 kg up.
for (const kg of [97, 103, 117, 151]) for (const rp of [6, 7, 8, 9, 10]) for (const x of sug(H(S([kg, 3, rp])), '3 × 3', 'squat', rpe).kgs) assert.equal(x % 2.5, 0, `${kg} ${rp} ${x}`);

// Wired into suggestFor: only for the main lifts, only when a mode is on, other exercises untouched.
const w: Workouts = {
  ...emptyWorkouts,
  sessions: {
    '2026-12-18': { date: '2026-12-18', title: 'Squat', finishedAt: 1, newPRs: [], exercises: [
      { name: 'Back squat', dose: '3 × 5', planned: true, done: true, sets: [{ kg: 100, reps: 5, ok: true }, { kg: 100, reps: 5, ok: true }, { kg: 100, reps: 5, ok: true }] },
      { name: 'Leg curl', dose: '3 × 8–12', planned: true, done: true, sets: [{ kg: 40, reps: 12, ok: true }, { kg: 40, reps: 12, ok: true }, { kg: 40, reps: 12, ok: true }] },
    ] },
  },
};
setStrengthProvider(() => null);
const general = suggestFor(w, 'Back squat', '3 × 5', '2026-12-20')!;
setStrengthProvider(() => lin);
const withMode = suggestFor(w, 'Back squat', '3 × 5', '2026-12-20')!;
assert.deepEqual(withMode.kgs, [105, 105, 105]);
assert.ok(/Add 5 kg/.test(withMode.why));
assert.notEqual(withMode.why, general.why);
assert.deepEqual(suggestFor(w, 'Leg curl', '3 × 8–12', '2026-12-20'), (setStrengthProvider(() => null), suggestFor(w, 'Leg curl', '3 × 8–12', '2026-12-20')), 'not a main lift: same');
setStrengthProvider(() => null);

console.log('plCore ok');
