import assert from 'node:assert/strict';
import { stallOf, sessionScore } from '../src/stall';
import { blockOf, bumpSets, deloadDose, shiftReps, weekOf, type PlanCtx } from '../src/planEngine';
import { defaultInput, makePlan, noTune, type PlanInput } from '../src/planCore';

// stalls
assert.equal(stallOf([100, 100, 100, 100]), 3);
assert.equal(stallOf([100, 105, 105, 110]), 0, 'new bests reset');
assert.equal(stallOf([100, 100, 100, 100, 90]), 0, 'a deliberate drop resets');
assert.equal(stallOf([100, 100, 100, 100, 90, 95]), 0, 'and the climb back is progress');
assert.equal(stallOf([100]), 0);
assert.ok(sessionScore([{ kg: 20, reps: 10 }]) > sessionScore([{ kg: 20, reps: 8 }]));
assert.ok(sessionScore([{ kg: 0, reps: 12 }]) === 12, 'bodyweight uses reps');

// dose helpers
assert.equal(bumpSets('3 × 8–12', 1), '4 × 8–12');
assert.equal(bumpSets('4 × 6–10', 5), '5 × 6–10', 'capped at 5');
assert.equal(bumpSets('3 × 8–12', -5), '2 × 8–12', 'floor of 2');
assert.equal(deloadDose('4 × 6–10'), '2 × 6–10');
assert.equal(deloadDose('3 × 8–12'), '2 × 8–12');
assert.equal(shiftReps('4 × 6–10'), '4 × 12–15');
assert.equal(shiftReps('3 × 8–12'), '3 × 5–8');
assert.equal(shiftReps('3 × 30–45 seconds'), '3 × 30–45 seconds');

// blocks
const MON = new Date(2026, 11, 7, 12).getTime(); // a Monday
const W = weekOf(MON);
assert.equal(weekOf(MON + 6 * 86_400_000), W, 'Sunday is the same week');
assert.equal(weekOf(MON + 7 * 86_400_000), W + 1);
assert.deepEqual(blockOf(MON, { blockStartWeek: W }), { week: 1, due: false, deload: false, round: 0 });
assert.equal(blockOf(MON + 21 * 86_400_000, { blockStartWeek: W }).due, true, 'week 4 suggests an easy week');
assert.equal(blockOf(MON + 21 * 86_400_000, { blockStartWeek: W }).deload, false, 'but waits for a yes');
assert.equal(blockOf(MON + 21 * 86_400_000, { blockStartWeek: W, easyWeek: W + 3 }).deload, true);
assert.deepEqual(blockOf(MON + 28 * 86_400_000, { blockStartWeek: W }), { week: 1, due: false, deload: false, round: 1 });
assert.equal(blockOf(MON, {}).week, 1, 'no start means week one');

// plans
const input: PlanInput = { ...defaultInput, goal: 'build', experience: 'some', trainDays: [1, 2, 4, 5], equipment: 'gym', minutes: 60 };
const ctx = (extra: Partial<PlanCtx> = {}, days = 0): PlanCtx => ({ now: MON + days * 86_400_000, weekly: null, stall: {}, dropped: [], keep: [], ...extra });
const names = (p: ReturnType<typeof makePlan>) => p.days.flatMap((d) => d.lines.map((l) => l.name));
const base = makePlan(input, { ...noTune, blockStartWeek: W }, ctx());
assert.equal(base.block?.deload, false);
assert.deepEqual(makePlan(input, { ...noTune, blockStartWeek: W }, ctx()), base, 'deterministic');

// deload week: same exercises, fewer sets
const waiting = makePlan(input, { ...noTune, blockStartWeek: W }, ctx({}, 21));
assert.equal(waiting.block?.due, true);
assert.equal(waiting.block?.deload, false, 'no yes, no change');
assert.deepEqual(waiting.days.map((d) => d.lines), base.days.map((d) => d.lines));
const easy = makePlan(input, { ...noTune, blockStartWeek: W, easyWeek: W + 3 }, ctx({}, 21));
assert.equal(easy.block?.deload, true);
assert.deepEqual(names(easy), names(base));
const setsOf = (p: typeof base) => p.days.flatMap((d) => d.lines.filter((l) => /^\d+ ×/.test(l.dose) && !/second|stretch/.test(l.name))).reduce((a, l) => a + Number(l.dose[0]), 0);
assert.ok(setsOf(easy) < setsOf(base) * 0.8);
assert.ok(easy.why.some((w) => w.startsWith('Easy week')));

// rotation: accessories change each block, the first two lifts of a day do not
const next = makePlan(input, { ...noTune, blockStartWeek: W }, ctx({}, 28));
for (const d of [1, 2, 4, 5]) assert.deepEqual(next.days[d].lines.slice(0, 2).map((l) => l.name), base.days[d].lines.slice(0, 2).map((l) => l.name), 'main lifts stay');
assert.notDeepEqual(names(next), names(base), 'accessories rotate');
// a progressing accessory is kept
const acc = base.days[1].lines[3].name;
const kept = makePlan(input, { ...noTune, blockStartWeek: W }, ctx({ keep: [acc] }, 28));
assert.ok(kept.days[1].lines.some((l) => l.name === acc), 'kept through rotation');

// stuck for six sessions or swapped away twice: a variation instead
const first = base.days[1].lines[0].name;
const swapped = makePlan(input, { ...noTune, blockStartWeek: W }, ctx({ stall: { [first]: 6 } }));
assert.ok(!swapped.days[1].lines.some((l) => l.name === first));
assert.ok(swapped.changes?.some((c) => c.key === `stall:${first}` && c.text.startsWith('Swapped')), 'says why');
const undone = makePlan(input, { ...noTune, blockStartWeek: W, dismissed: [`stall:${first}`] }, ctx({ stall: { [first]: 6 } }));
assert.ok(undone.days[1].lines.some((l) => l.name === first), 'undo brings it back');
assert.ok(!undone.changes?.length);
const dropped = makePlan(input, { ...noTune, blockStartWeek: W }, ctx({ dropped: [first] }));
assert.ok(!dropped.days[1].lines.some((l) => l.name === first));

// volume: too little chest adds a set, too much back takes one off, once per muscle
const vol = makePlan(input, { ...noTune, blockStartWeek: W }, ctx({ weekly: { chest: 4, back: 30, quads: 14, hamstrings: 14, shoulders: 14, biceps: 10, triceps: 10, abs: 8 } }));
assert.ok(vol.changes?.some((c) => c.text.includes('Added a set for chest')));
assert.ok(vol.changes?.some((c) => c.text.includes('Took a set off back')));
assert.ok(setsOf(vol) !== setsOf(base));
assert.equal(vol.changes?.filter((c) => c.text.includes('for chest')).length, 1);
assert.ok(vol.changes?.every((c) => c.key.startsWith('vol:') && c.key.includes('@')));
const vkey = vol.changes?.find((c) => c.text.includes('for chest'))?.key as string;
const volUndone = makePlan(input, { ...noTune, blockStartWeek: W, dismissed: [vkey] }, ctx({ weekly: { chest: 4, back: 30, quads: 14, hamstrings: 14, shoulders: 14, biceps: 10, triceps: 10, abs: 8 } }));
assert.ok(!volUndone.changes?.some((c) => c.text.includes('for chest')), 'undone volume change');
assert.ok(volUndone.changes?.some((c) => c.text.includes('off back')), 'others stay');
assert.deepEqual(names(vol), names(base), 'volume never changes exercises');

// styles
const day0 = (s: PlanInput['style']) => makePlan({ ...input, style: s }, { ...noTune, blockStartWeek: W }, ctx()).days[1].lines;
assert.equal(day0('strength')[0].dose, '3 × 5–8');
assert.equal(day0('strength')[3].dose, '3 × 8–10');
assert.equal(day0('size')[0].dose, '3 × 8–12');
assert.equal(day0('size')[3].dose, '3 × 10–15');
assert.equal(makePlan({ ...input, experience: 'experienced', style: 'strength' }, noTune, ctx()).days[1].lines[0].dose, '4 × 4–6');

// priority muscles: first, with an extra exercise and set
const pri = makePlan({ ...input, trainDays: [1, 3, 5], split: 'full', priority: ['biceps'] }, { ...noTune, blockStartWeek: W }, ctx());
const lines = pri.days[1].lines;
assert.ok(['Biceps curl', 'Hammer curl', 'Cable curl', 'Chin-up', 'Backpack curl'].includes(lines[0].name), 'priority muscle leads');
const bis = lines.filter((l) => ['Biceps curl', 'Hammer curl', 'Cable curl', 'Chin-up', 'Backpack curl'].includes(l.name));
assert.ok(bis.length >= 2, 'with an extra exercise');
assert.ok(pri.why.some((w) => w.startsWith('Bringing up')));

// no history: exactly the old behaviour, no engine lines
const plain = makePlan(input, noTune, undefined);
assert.equal(plain.block?.week, 1);
assert.ok(!plain.why.some((w) => /Added a set|Took a set|Easy week/.test(w)));
assert.ok(!plain.changes?.length);
// skipped three times: left out, with the reason
import { ctxFrom } from '../src/planEngine';
import { groupOf } from '../src/planCore';
const mk = (date: string, done: boolean) => ({ date, title: 'x', finishedAt: 1, newPRs: [], exercises: [{ name: 'Leg extension', dose: '3 × 8–12', planned: true, done, sets: [{ reps: 10, kg: 20, ok: done }] }, { name: 'Leg press', dose: '3 × 8–12', planned: true, done: true, sets: [{ reps: 10, kg: 60, ok: true }] }] });
const hist = { sessions: Object.fromEntries(['2026-11-20', '2026-11-23', '2026-11-26', '2026-11-30'].map((d) => [d, mk(d, false)])) } as never;
const c = ctxFrom(hist, MON, groupOf);
assert.ok(c.dropped.includes('Leg extension') && c.skipped?.includes('Leg extension'), 'three skips');
assert.ok(!c.dropped.includes('Leg press'));
console.log('ok');
import { restByDose } from '../src/workoutCore';
assert.equal(restByDose('Bench press', '4 × 4–6'), 180);
assert.equal(restByDose('Bench press', '3 × 5–8'), 120);
assert.equal(restByDose('Seated cable row', '3 × 8–12'), restByDose('Seated cable row'));
assert.equal(restByDose('Lat pulldown', '3 × 10–15'), 60);
assert.equal(restByDose('Plank', '3 × 30–45 seconds'), 60);
assert.ok(restByDose('Biceps curl') >= 60);
console.log('rest ok');
