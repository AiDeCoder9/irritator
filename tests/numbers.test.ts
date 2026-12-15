import { bodyWeightOf } from '../src/workoutCore';
// Batch 3: numbers that were wrong. Dates are worked out in a time zone with daylight saving.
process.env.TZ = 'America/Los_Angeles';

import assert from 'node:assert/strict';
import { addDays, daysBetween, noonOn } from '../src/dateCore';
import { formOf, FORM_START, FORM_WINDOW_DAYS } from '../src/formCore';
import { addEntry, lastDays, statsOf, ymd } from '../src/progressCore';
import { goalMinutes, starterDefaults, withBest } from '../src/starterCore';
import { isTimed } from '../src/timerCore';
import { needsWeight, verdictFor } from '../src/targetCore';
import { lastKgOf, lastLabel } from '../src/workoutCore';
import { keepTune, noTune } from '../src/planCore';
import { daysBefore, wText } from '../src/bodyExtraCore';
import { goalLine, goalSkipLine } from '../src/goalCore';
import { weekReview } from '../src/reviewCore';

const all = [true, true, true, true, true, true, true];

// --- Timers: only real holds are timed. "Hanging knee raise" and "Hang clean" are counted in reps.
for (const n of ['Plank', 'Side plank', 'Dead hang', 'Bar hang', 'Wall sit', 'Farmer carry', 'Hollow body hold', 'L-sit hold']) assert.equal(isTimed(n, '3 x 8'), true, n);
for (const n of ['Hanging knee raise', 'Hanging leg raise', 'Hang clean', 'Hang power clean', 'Bench press', 'Biceps curl']) assert.equal(isTimed(n, '3 x 8'), false, n);
assert.equal(isTimed('Anything', '3 x 30 seconds'), true);

// --- "Last": a reps-only set is reps, not kilograms.
assert.equal(lastLabel({ kg: 0, reps: 12 }), '12');
assert.equal(lastLabel({ kg: 40, reps: 8 }), '40 × 8');
assert.ok(Number.isNaN(lastKgOf('12')));
assert.ok(Number.isNaN(lastKgOf(null)));
assert.equal(lastKgOf('40 × 8'), 40);
assert.equal(lastKgOf('42.5 × 6'), 42.5);

// --- Daylight saving. In 2026 the clocks in Los Angeles go forward on Sunday 8 March (a 23 hour day).
const MAR9 = new Date(2026, 2, 9, 0, 30).getTime();
// Stepping by fixed 24 hours skips Sunday 8 March: this is the old bug.
assert.equal(ymd(MAR9 - 86_400_000), '2026-03-07');
assert.equal(ymd(addDays(MAR9, -1)), '2026-03-08');
assert.equal(ymd(addDays(MAR9, -2)), '2026-03-07');
assert.equal(new Date(addDays(MAR9, -2)).getHours(), 0); // the clock time is kept
const cells = lastDays([], all, MAR9, 5);
assert.deepEqual(cells.map((c) => c.date), ['2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08', '2026-03-09']);
// The same on the day the clocks go back (Sunday 1 November, a 25 hour day).
const NOV2 = new Date(2026, 10, 2, 23, 30).getTime();
assert.deepEqual(lastDays([], all, NOV2, 4).map((c) => c.date), ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02']);
assert.equal(daysBetween(new Date(2026, 2, 1, 22).getTime(), new Date(2026, 2, 15, 1).getTime()), 14);
assert.equal(ymd(noonOn(MAR9)), '2026-03-09');
// A week from 2 March has 7 distinct days even across the change.
const wk = Array.from({ length: 14 }, (_, i) => ymd(addDays(new Date(2026, 2, 1, 23, 30).getTime(), i)));
assert.equal(new Set(wk).size, 14);
// daysBefore and the weekly review use calendar days too.
assert.equal(daysBefore('2026-03-09', 1), '2026-03-08');
assert.equal(daysBefore('2026-03-09', 2), '2026-03-07');
const rv = weekReview({ now: MAR9, history: [], days: all, streak: 0, waterTotalOn: () => 0, waterGoalOn: () => 1, kcalOn: () => 0, kcalTargetOn: () => 0, weightLog: [] });
assert.equal(rv.from, '2026-03-02');
assert.equal(rv.to, '2026-03-08'); // the seven days before today include Sunday 8 March
// This week's stats, counted from Monday, include Sunday 8 March when it is the day before.
const e8 = addEntry([], new Date(2026, 2, 8, 6).getTime(), 'done', MAR9);
const st = statsOf(e8, all, 1, 1, MAR9);
assert.equal(st.weekDone, 0); // Monday 9 March is a new week; Sunday belongs to the last one

// --- Form: not cut off at 400 days. 600 days of done days, then 3 missed days, is a lower score than the same without them.
const NOW = new Date(2026, 11, 14, 12).getTime();
let h: ReturnType<typeof addEntry> = [];
for (let i = 600; i >= 4; i--) h = addEntry(h, addDays(NOW, -i), 'done', NOW);
const f1 = formOf(h, all, NOW);
assert.ok(f1.score < 100, 'the 3 days since the last entry count against it'); // 3 scheduled days missed
assert.equal(f1.missRun, 3);
assert.equal(f1.comeback, true);
// History from 3000 days ago reads only the last two years, and does not hang.
let old = addEntry([], addDays(NOW, -3000), 'done', NOW);
old = addEntry(old, addDays(NOW, -1), 'done', NOW);
const f2 = formOf(old, all, NOW);
assert.ok(f2.hasHistory);
assert.ok(f2.score >= 0 && f2.score <= 100);
assert.equal(FORM_WINDOW_DAYS, 730);
// A short history works as before: 3 done days from the start is 50 + 15.
let s3: ReturnType<typeof addEntry> = [];
for (let i = 3; i >= 1; i--) s3 = addEntry(s3, addDays(NOW, -i), 'done', NOW);
assert.equal(formOf(s3, all, NOW).score, FORM_START + 15);

// --- Starter goal never drops below the best reached, even if the log is trimmed.
const log = (d: number) => ({ date: ymd(addDays(NOW, -d)), minutes: 10, steps: null, how: 'walk' as const });
const full = { ...starterDefaults, perWeek: 3, startMin: 10, log: [log(0), log(1), log(2), log(7), log(8), log(9)] };
const g = goalMinutes(full, NOW);
assert.ok(g > 10);
const saved = withBest(full, NOW);
assert.equal(saved.bestMin, g);
const trimmed = { ...saved, log: [log(0)] };
assert.equal(goalMinutes(trimmed, NOW), g);
assert.equal(goalMinutes({ ...trimmed, bestMin: 99 }, NOW), 30); // capped
assert.equal(withBest(saved, NOW), saved); // no change when nothing moved

// --- Target: without a weight, a paced target gets no verdict (it used to guess 70 kg).
const p = { sex: 'male' as const, level: 'some' as const, blocked: false };
const paced = { card: 'm-lbulk', sizeKg: 2, date: ymd(addDays(NOW, 120)), startedAt: NOW };
assert.equal(needsWeight(paced, { weightKg: null, blocked: false }), true);
assert.equal(verdictFor(paced, { ...p, weightKg: null }, NOW), null);
assert.notEqual(verdictFor(paced, { ...p, weightKg: 70 }, NOW), null);
assert.equal(needsWeight(paced, { weightKg: 70, blocked: false }), false);
// No size or no date: nothing to judge, so no weight is needed.
assert.equal(needsWeight({ ...paced, date: null }, { weightKg: null, blocked: false }), false);
assert.equal(needsWeight({ card: 'm-recomp', sizeKg: null, date: null }, { weightKg: null, blocked: false }), false);
// Blocked (under 18 and so on): no pace numbers at all, so no prompt either.
assert.equal(needsWeight(paced, { weightKg: null, blocked: true }), false);

// --- Units: goal text follows the chosen unit. Stored values stay in kg.
const LB = { weight: 'lb' as const, length: 'in' as const };
const KGU = { weight: 'kg' as const, length: 'cm' as const };
assert.equal(wText(72.5, KGU), '72.5 kg');
assert.equal(wText(0.25, KGU), '0.25 kg'); // kilograms are shown exactly as stored
assert.equal(wText(72.5, LB), '159.8 lb');
const plan = { kind: 'plan' as const, weeks: 6, date: NOW, perWeek: 0.5, diffKg: 3 };
assert.match(goalLine(plan, 70), /^3 kg to go\. About 6 weeks at 0\.5 kg a week/);
assert.match(goalLine(plan, 70, LB), /^6\.6 lb to go\. About 6 weeks at 1\.1 lb a week/);
assert.equal(goalLine({ kind: 'reached', weeks: 0, date: NOW, perWeek: 0.5, diffKg: 0 }, 70, LB), 'You are at 154.3 lb. Goal reached.');
assert.match(goalSkipLine(plan, 70, 4, false, LB) ?? '', /^Your goal: 154\.3 lb by /);
assert.match(goalSkipLine(plan, 70, 4) ?? '', /^Your goal: 70 kg by /);

// --- Updating the plan keeps the tuning that still applies.
const tune = { level: -1, moved: { 1: 2, 5: 6 }, feedback: 'much' as const, checkedOn: '2026-12-10', log: [{ at: 1, text: 'x', prevLevel: 0, prevMoved: {} }], easyWeek: 4, deloadWeek: 3, declinedWeek: 2, dismissed: ['stall:Bench press'], blockStartWeek: 1 };
const kept = keepTune(tune, { trainDays: [1, 3, 5] });
assert.equal(kept.level, -1);
assert.equal(kept.easyWeek, 4);
assert.equal(kept.deloadWeek, 3);
assert.equal(kept.declinedWeek, 2);
assert.deepEqual(kept.dismissed, ['stall:Bench press']);
assert.equal(kept.log.length, 1);
assert.deepEqual(kept.moved, { 1: 2, 5: 6 }); // Monday still trains and Tuesday is free; Friday still trains and Saturday is free
// A moved day goes when it no longer applies: Monday is no longer a training day, and Saturday is now one.
assert.deepEqual(keepTune(tune, { trainDays: [3, 5, 6] }).moved, {});
// Wednesday now trains where Monday moved to.
assert.deepEqual(keepTune(tune, { trainDays: [1, 2, 5] }).moved, { 5: 6 });
assert.equal(keepTune(undefined, { trainDays: [1] }), noTune);

console.log('numbers ok');

/* ---- weight set at a workout ---- */
{
  const base = { date: '2026-12-15', title: 'Push', exercises: [], finishedAt: null, newPRs: [] };
  assert.equal(bodyWeightOf(base), null);
  assert.equal(bodyWeightOf({ ...base, bodyAfter: 69.2 }), 69.2, 'only an after weight is used when that is all there is');
  assert.equal(bodyWeightOf({ ...base, bodyBefore: 70, bodyAfter: 69.2 }), 70, 'the before weight wins, the after one is lower from sweat');
}
