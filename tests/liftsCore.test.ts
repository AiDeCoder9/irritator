import assert from 'node:assert/strict';
import { e1rmFromPrs, liftRows, totalOf } from '../src/liftsCore';
import { newProfile } from '../src/sportCore';
import { emptyWorkouts, setSetRpe, topSetIndex, type Session } from '../src/workoutCore';

const now = new Date('2026-12-19T12:00:00').getTime();
const prs = {
  'Back squat': { kg: 140, reps: 5, date: '2026-12-10' },
  'Bench press': { kg: 100, reps: 3, date: '2026-12-01' },
  'Romanian deadlift': { kg: 200, reps: 8, date: '2026-12-10' }, // not the main lift
  Deadlift: { kg: 200, reps: 1, date: '2026-01-01' }, // too old
};
const sq = e1rmFromPrs(prs, 'squat', now)!;
assert.ok(sq.kg > 140 && sq.date === '2026-12-10');
assert.equal(e1rmFromPrs(prs, 'deadlift', now), null);

const p = newProfile('powerlifting', now);
const rows = liftRows(p, prs, now, ['squat', 'bench', 'deadlift']);
assert.equal(rows[2].src, 'none');
assert.equal(rows[0].src, 'log');
assert.ok(rows[0].tm! < rows[0].e1rm!);
const t = totalOf(rows)!;
assert.equal(t.partial, true);

// A typed max newer than the log wins; a tie goes to the log.
const typed = { ...p, pl: { method: 'recommended' as const, tmPct: 0.9 as const, maxes: { deadlift: { kg: 220, reps: 1, date: '2026-12-18', src: 'typed' as const } } } };
const r2 = liftRows(typed, prs, now, ['deadlift'])[0];
assert.equal(r2.e1rm, 220);
assert.equal(r2.src, 'typed');
assert.equal(totalOf([]), null);

// Top set and RPE
const s: Session = { id: 's', date: '2026-12-19', name: 'x', exercises: [{ name: 'Back squat', dose: '3 × 5', sets: [{ reps: 5, kg: 60, ok: true, type: 'warmup' }, { reps: 5, kg: 100, ok: true }, { reps: 5, kg: 110, ok: true }, { reps: 5, kg: 120 }] }] } as unknown as Session;
assert.equal(topSetIndex(s.exercises[0]), 2);
const s2 = setSetRpe(s, 0, 2, 8.5 as number);
assert.equal(s2.exercises[0].sets[2].rpe, 8.5);
assert.equal(setSetRpe(s2, 0, 2, null).exercises[0].sets[2].rpe, undefined);
assert.equal(setSetRpe(s, 0, 2, 3).exercises[0].sets[2].rpe, undefined);
void emptyWorkouts;
console.log('liftsCore ok');
