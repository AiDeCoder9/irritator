import assert from 'node:assert/strict';
import { adjustTimer, overBy } from '../src/timerCore';
import { compareLast, setCount, setsByBucket, volumeOf, weekSets } from '../src/muscleStats';
import { addDropSet, snapKg, realKg, complete, currentIndex, doneSets, editSet, emptyWorkouts, finish, groupOf, kindsOf, linkSuperset, restAfter, roundDone, setEffort, setKind, startSession, suggestFor, toggleRound, toggleSetOk, unlinkSuperset, working, type Session, type SetLog, type Workouts } from '../src/workoutCore';

let n = 0;
const t = (name: string, f: () => void) => { f(); n++; console.log('ok', name); };
const S = (kg: number, reps: number, extra: Partial<SetLog> = {}): SetLog => ({ kg, reps, ...extra });
const day = { weekday: 1, kind: 'strength' as never, focus: 'push' as never, title: 'Push A', minutes: 50, lines: [{ name: 'Bench press', dose: '3 × 8–12' }, { name: 'Cable fly', dose: '3 × 10–15' }, { name: 'Triceps pushdown', dose: '3 × 10–12' }] };

t('warm-up: light sets before the first heavy set', () => {
  assert.deepEqual(kindsOf([S(40, 10), S(60, 8), S(62.5, 8)]), ['warmup', 'normal', 'normal']);
  assert.deepEqual(kindsOf([S(20, 10), S(40, 8), S(60, 8)]), ['warmup', 'warmup', 'normal']);
});
t('pyramid and back-off sets are not warm-ups', () => {
  assert.deepEqual(kindsOf([S(50, 10), S(55, 8), S(60, 6)]), ['normal', 'normal', 'normal']);
  assert.deepEqual(kindsOf([S(60, 8), S(60, 8), S(40, 12)]), ['normal', 'normal', 'normal']);
});
t('no weight means no warm-ups', () => {
  assert.deepEqual(kindsOf([S(0, 12), S(0, 12)]), ['normal', 'normal']);
  assert.deepEqual(kindsOf([S(60, 8)]), ['normal']);
});
t('drop set needs a lower weight and a short gap', () => {
  assert.deepEqual(kindsOf([S(60, 8, { at: 0 }), S(50, 8, { at: 30_000 })]), ['normal', 'drop']);
  assert.deepEqual(kindsOf([S(60, 8, { at: 0 }), S(50, 8, { at: 120_000 })]), ['normal', 'normal']);
  assert.deepEqual(kindsOf([S(60, 8), S(50, 8)]), ['normal', 'normal']);
  assert.deepEqual(kindsOf([S(60, 8, { at: 0 }), S(58, 8, { at: 20_000 })]), ['normal', 'normal']);
});
t('manual type wins', () => {
  assert.deepEqual(kindsOf([S(40, 10, { type: 'normal' }), S(60, 8)]), ['normal', 'normal']);
  assert.deepEqual(kindsOf([S(60, 8, { type: 'warmup' }), S(62.5, 8)]), ['warmup', 'normal']);
  assert.deepEqual(kindsOf([S(60, 8), S(60, 8, { type: 'drop' })]), ['normal', 'drop']);
});
t('working excludes warm-ups and drops', () => {
  assert.equal(working([S(40, 10), S(60, 8), S(62.5, 8)]).length, 2);
  assert.equal(working([S(60, 8, { at: 0 }), S(50, 8, { at: 10_000 })]).length, 1);
});

const mk = (): Session => startSession('2026-12-02', day as never, emptyWorkouts);
t('new session: no weights are invented', () => {
  const s = mk();
  assert.equal(s.exercises[0].sets[0].kg, 0);
  assert.equal(s.exercises[0].sets.length, 3);
});
t('editing a set carries to later unticked sets, not earlier or ticked ones', () => {
  let s = mk();
  s = toggleSetOk(s, 0, 0, 1000);
  s = editSet(s, 0, 1, { kg: 60 });
  assert.deepEqual(s.exercises[0].sets.map((x) => x.kg), [0, 60, 60]);
  s = toggleSetOk(s, 0, 1, 2000);
  s = editSet(s, 0, 0, { kg: 50 });
  assert.deepEqual(s.exercises[0].sets.map((x) => x.kg), [50, 60, 60]);
  assert.equal(s.exercises[0].done, true);
});
t('editing reps carries only to sets that had the old reps', () => {
  let s = mk();
  s = editSet(s, 0, 0, { reps: 10 });
  assert.deepEqual(s.exercises[0].sets.map((x) => x.reps), [10, 10, 10]);
  s = editSet(s, 0, 1, { reps: 6 });
  s = editSet(s, 0, 0, { reps: 9 });
  assert.deepEqual(s.exercises[0].sets.map((x) => x.reps), [9, 6, 6]);
});
t('editing does not tick or mark the exercise done', () => {
  const s = editSet(mk(), 0, 0, { kg: 60 });
  assert.equal(s.exercises[0].done, false);
  assert.equal(s.exercises[0].sets[0].ok, undefined);
});
t('ticking stamps the time; unticking clears it and the done flag', () => {
  let s = toggleSetOk(mk(), 0, 0, 5000);
  assert.equal(s.exercises[0].sets[0].at, 5000);
  assert.equal(s.exercises[0].done, true);
  s = toggleSetOk(s, 0, 0, 6000);
  assert.equal(s.exercises[0].sets[0].at, undefined);
  assert.equal(s.exercises[0].done, false);
});
t('current exercise follows the ticks', () => {
  let s = mk();
  assert.equal(currentIndex(s), 0);
  for (let k = 0; k < 3; k++) s = toggleSetOk(s, 0, k, k * 1000);
  assert.equal(complete(s.exercises[0]), true);
  assert.equal(currentIndex(s), 1);
});
t('rest after a set, and before the next exercise', () => {
  let s = mk();
  const r = restAfter(s, 0, 0, emptyWorkouts);
  assert.equal(r?.sec, 120);
  assert.equal(r?.next, 'Bench press set 2');
  for (let k = 0; k < 3; k++) s = toggleSetOk(s, 0, k, k);
  const last = restAfter(s, 0, 2, emptyWorkouts);
  assert.equal(last?.next, 'Cable fly set 1');
  for (const i of [1, 2]) for (let k = 0; k < 3; k++) s = toggleSetOk(s, i, k, k);
  assert.equal(restAfter(s, 2, 2, emptyWorkouts), null);
});
t('only ticked sets count for the record', () => {
  let s = mk();
  s = editSet(s, 0, 0, { kg: 60 });
  s = toggleSetOk(s, 0, 0, 0);
  s = editSet(s, 0, 1, { kg: 100 });
  const w = finish(emptyWorkouts, s, 9);
  assert.equal(w.prs['Bench press'].kg, 60);
});
t('effort feeds suggestions: 0 more reps holds the weight', () => {
  let s = mk();
  s = editSet(s, 0, 0, { kg: 60, reps: 12 });
  for (let k = 0; k < 3; k++) s = toggleSetOk(s, 0, k, k * 100000);
  s = setEffort(s, 0, 0);
  const w = finish(emptyWorkouts, s, 9);
  const sg = suggestFor(w, 'Bench press', '3 × 8–12', '2026-12-09');
  assert.deepEqual(sg?.kgs, [60, 60, 60]);
  const s2 = setEffort(s, 0, 5);
  const sg2 = suggestFor(finish(emptyWorkouts, s2, 9), 'Bench press', '3 × 8–12', '2026-12-09');
  assert.ok((sg2?.kgs[0] ?? 0) > 60);
  assert.equal(setEffort(s2, 0, null).exercises[0].effort, undefined);
});
t('suggestion prefills one more rep than last time', () => {
  let s = mk();
  s = editSet(s, 0, 0, { kg: 60, reps: 10 });
  for (let k = 0; k < 3; k++) s = toggleSetOk(s, 0, k, k * 100000);
  const w = finish(emptyWorkouts, s, 9);
  const next = startSession('2026-12-09', day as never, w);
  assert.deepEqual(next.exercises[0].sets.map((x) => [x.kg, x.reps]), [[60, 11], [60, 11], [60, 11]]);
});
t('manual set kind override', () => {
  const s = setKind(mk(), 0, 0, 'warmup');
  assert.equal(s.exercises[0].sets[0].type, 'warmup');
  assert.equal(setKind(s, 0, 0, null).exercises[0].sets[0].type, undefined);
});
t('superset: link, rounds, rest after the last move', () => {
  let s = linkSuperset(mk(), 0);
  assert.deepEqual(groupOf(s, 0), [0, 1]);
  assert.deepEqual(groupOf(s, 1), [0, 1]);
  assert.deepEqual(groupOf(s, 2), [2]);
  assert.equal(restAfter(s, 0, 0, emptyWorkouts), null);
  assert.equal(restAfter(s, 1, 0, emptyWorkouts)?.next, 'Bench press round 2');
  s = toggleRound(s, [0, 1], 0, 100);
  assert.equal(roundDone(s, [0, 1], 0), true);
  s = toggleRound(s, [0, 1], 0, 200);
  assert.equal(roundDone(s, [0, 1], 0), false);
  assert.deepEqual(groupOf(unlinkSuperset(s, 0), 0), [0]);
});
t('timer: add and take away seconds, overtime counts up', () => {
  const tm = { exercise: 'x', set: 0, seconds: 90, endAt: 100_000, rest: true };
  assert.equal(adjustTimer(tm, 15, 50_000).endAt, 115_000);
  assert.equal(adjustTimer(tm, -15, 50_000).endAt, 85_000);
  assert.equal(adjustTimer(tm, -999, 50_000).endAt, 51_000);
  assert.equal(overBy(tm, 99_000), 0);
  assert.equal(overBy(tm, 112_000), 12);
});

const logged = (date: string, title: string, bench: number, mins = 50): Session => {
  let s = startSession(date, { ...day, title } as never, emptyWorkouts);
  s = { ...s, startedAt: 60_000 };
  s = editSet(s, 0, 0, { kg: bench, reps: 8 });
  for (let k = 0; k < 3; k++) s = toggleSetOk(s, 0, k, k * 100000);
  return { ...s, finishedAt: 60_000 + mins * 60_000 };
};
t('sets per muscle count done working sets only, in a 7 day window', () => {
  const a = logged('2026-12-01', 'Push A', 60);
  const b = logged('2026-11-20', 'Push A', 55);
  const w: Workouts = { ...emptyWorkouts, sessions: { [a.date]: a, [b.date]: b } };
  const wk = weekSets(w, '2026-12-02');
  assert.equal(wk.Chest, 3);
  assert.equal(wk.Back, 0);
  assert.equal(weekSets(w, '2026-12-07').Chest, 3);
  assert.equal(weekSets(w, '2026-12-08').Chest, 0);
  assert.equal(setsByBucket(a.exercises).Arms, 0);
  assert.equal(setCount(a.exercises), 3);
});
t('compare with the last workout of the same title', () => {
  const prev = logged('2026-11-25', 'Push A', 60, 56);
  const now = logged('2026-12-02', 'Push A', 62.5, 52);
  const w: Workouts = { ...emptyWorkouts, sessions: { [prev.date]: prev } };
  const c = compareLast(w, now);
  assert.equal(c?.lifts[0].diffKg, 2.5);
  assert.equal(c?.minutes, -4);
  assert.ok((c?.volumePct ?? 0) > 0);
  assert.equal(volumeOf(now.exercises), Math.round(62.5 * 8 * 3));
  assert.equal(compareLast(emptyWorkouts, now), null);
  assert.equal(compareLast(w, { ...now, title: 'Pull A' }), null);
});
t('doneSets falls back to all sets when nothing was ticked', () => {
  const s = mk();
  assert.equal(doneSets(s.exercises[0]).length, 3);
  assert.equal(doneSets(toggleSetOk(s, 0, 1, 1).exercises[0]).length, 1);
});
t('finishing again after an edit keeps the first finish time', () => {
  let s = mk();
  s = toggleSetOk(s, 0, 0, 0);
  const w1 = finish(emptyWorkouts, s, 1000);
  const saved = w1.sessions[s.date];
  assert.equal(saved.finishedAt, 1000);
  const w2 = finish(w1, editSet(saved, 0, 0, { kg: 65 }), 9_999_999);
  assert.equal(w2.sessions[s.date].finishedAt, 1000);
  assert.equal(w2.sessions[s.date].exercises[0].sets[0].kg, 65);
});

t('weights stay real: 2.5 kg steps from 10 kg, never 16.25', () => {
  assert.equal(snapKg(16.25), 15);
  assert.equal(snapKg(16.3), 17.5);
  assert.equal(snapKg(21.25), 20);
  assert.equal(snapKg(7.25), 7);
  assert.equal(realKg(11), 11);
  assert.equal(realKg(16.25), 15);
  const log = (date: string, kg: number, reps: number): Workouts => {
    let s = startSession(date, day as never, emptyWorkouts);
    s = editSet(s, 0, 0, { kg, reps }); s = editSet(s, 0, 1, { kg, reps }); s = editSet(s, 0, 2, { kg, reps });
    for (let k = 0; k < 3; k++) s = toggleSetOk(s, 0, k, k * 100000);
    return finish(emptyWorkouts, s, 9);
  };
  const up = suggestFor(log('2026-12-01', 15, 12), 'Bench press', '3 × 8–12', '2026-12-09');
  assert.deepEqual(up?.kgs, [17.5, 17.5, 17.5]);
  const same = suggestFor(log('2026-12-01', 16.25, 9), 'Bench press', '3 × 8–12', '2026-12-09');
  assert.deepEqual(same?.kgs, [15, 15, 15]);
  const small = suggestFor(log('2026-12-01', 6, 12), 'Bench press', '3 × 8–12', '2026-12-09');
  assert.ok(small?.kgs.every((k) => k * 2 === Math.round(k * 2) && k > 6));
});

console.log(`${n} passed`);
import { alternativesFlagged } from '../src/exercisePick';
t('replace list: fits first, greyed rows say why', () => {
  const all = alternativesFlagged('Bench press', 'gym', ['shoulders'], ['Bench press'], 20);
  assert.ok(all.some((a) => a.ok));
  assert.ok(all.filter((a) => !a.ok).every((a) => a.why.length > 0));
  const firstBad = all.findIndex((a) => !a.ok);
  assert.ok(firstBad === -1 || all.slice(firstBad).every((a) => !a.ok));
  const home = alternativesFlagged('Bench press', 'none', [], ['Bench press'], 20);
  assert.ok(home.some((a) => !a.ok && a.why === 'Needs equipment') || home.every((a) => a.ok));
  assert.deepEqual(alternativesFlagged('No such lift', 'gym', [], []), []);
});
t('drop set: lighter, same reps, marked as drop', () => {
  let s = mk();
  s = editSet(s, 0, 0, { kg: 40, reps: 8 });
  const before = s.exercises[0].sets.length;
  s = addDropSet(s, 0);
  const sets = s.exercises[0].sets;
  const d = sets[sets.length - 1];
  assert.equal(sets.length, before + 1);
  assert.equal(d.type, 'drop');
  assert.ok(d.kg < 40 && d.kg > 0);
});

t('finishing again after an edit keeps the first finish time', () => {
  let s = mk();
  s = toggleSetOk(s, 0, 0, 0);
  const w1 = finish(emptyWorkouts, s, 1000);
  const saved = w1.sessions[s.date];
  assert.equal(saved.finishedAt, 1000);
  const w2 = finish(w1, editSet(saved, 0, 0, { kg: 65 }), 9_999_999);
  assert.equal(w2.sessions[s.date].finishedAt, 1000);
  assert.equal(w2.sessions[s.date].exercises[0].sets[0].kg, 65);
});

t('weights stay real: 2.5 kg steps from 10 kg, never 16.25', () => {
  assert.equal(snapKg(16.25), 15);
  assert.equal(snapKg(16.3), 17.5);
  assert.equal(snapKg(21.25), 20);
  assert.equal(snapKg(7.25), 7);
  assert.equal(realKg(11), 11);
  assert.equal(realKg(16.25), 15);
  const log = (date: string, kg: number, reps: number): Workouts => {
    let s = startSession(date, day as never, emptyWorkouts);
    s = editSet(s, 0, 0, { kg, reps }); s = editSet(s, 0, 1, { kg, reps }); s = editSet(s, 0, 2, { kg, reps });
    for (let k = 0; k < 3; k++) s = toggleSetOk(s, 0, k, k * 100000);
    return finish(emptyWorkouts, s, 9);
  };
  const up = suggestFor(log('2026-12-01', 15, 12), 'Bench press', '3 × 8–12', '2026-12-09');
  assert.deepEqual(up?.kgs, [17.5, 17.5, 17.5]);
  const same = suggestFor(log('2026-12-01', 16.25, 9), 'Bench press', '3 × 8–12', '2026-12-09');
  assert.deepEqual(same?.kgs, [15, 15, 15]);
  const small = suggestFor(log('2026-12-01', 6, 12), 'Bench press', '3 × 8–12', '2026-12-09');
  assert.ok(small?.kgs.every((k) => k * 2 === Math.round(k * 2) && k > 6));
});

console.log(`${n} passed`);
