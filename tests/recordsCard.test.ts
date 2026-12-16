import assert from 'node:assert/strict';
import { RECORD_TEMPLATES, recordsData, recordsFileName, recordTemplatesFor } from '../src/recordsCardCore';
import type { PR } from '../src/workoutCore';

const now = new Date('2026-12-16T10:00:00').getTime();
const prs: Record<string, PR> = {
  'Bench press': { kg: 80, reps: 5, date: '2026-12-14' },
  'Squat (Barbell)': { kg: 120, reps: 3, date: '2026-11-01' },
  Deadlift: { kg: 140, reps: 1, date: '2026-10-20' },
  'Romanian deadlift': { kg: 150, reps: 8, date: '2026-12-01' },
  'Pull-up': { kg: 0, reps: 12, date: '2026-12-10' },
  'Cable row': { kg: 50, reps: 10, date: '2026-09-01' },
  'Curl': { kg: 20, reps: 10, date: '2026-09-02' },
  'Empty': { kg: 0, reps: 0, date: '2026-09-02' },
};
const r = recordsData(prs, now);

assert.equal(r.total, 7); // a record with no reps is ignored
assert.equal(r.fresh, 2); // bench and pull-up are within 14 days; the Dec 1 deadlift is 15 days old
assert.equal(r.dateLong, 'December 16, 2026');
assert.equal(r.top.length, 5);
assert.equal(r.top[0].name, 'Romanian deadlift'); // 150 x 8 estimates 190, the heaviest
assert.equal(r.top[r.top.length - 1].name !== 'Pull-up', true); // bodyweight ranks after weighted lifts
assert.ok(!r.top.some((l) => l.name === 'Pull-up'));
assert.equal(r.hero?.name, 'Bench press'); // newest record
assert.equal(r.hero?.value, '80 kg × 5');
assert.equal(r.hero?.dateShort, 'Dec 14');

// Big three: the variants count as the main lift; Romanian deadlift does not.
assert.deepEqual(r.bigThree.map((b) => [b.label, b.kg]), [['Squat', 120], ['Bench', 80], ['Deadlift', 140]]);
assert.equal(r.bigTotal, 340);
const two = recordsData({ 'Bench press': prs['Bench press'], Squat: prs['Squat (Barbell)'] }, now);
assert.equal(two.bigTotal, 200);
assert.deepEqual(two.bigThree.map((b) => b.kg), [120, 80, null]);
const one = recordsData({ 'Bench press': prs['Bench press'] }, now);
assert.equal(one.bigTotal, null);

// Asking for one lift puts its card first; an unknown name falls back to the newest.
const ask = recordsData(prs, now, 'Squat (Barbell)');
assert.equal(ask.hero?.name, 'Squat (Barbell)');
assert.equal(recordTemplatesFor(ask)[0].id, 'R2');
assert.equal(recordTemplatesFor(r)[0].id, 'R1');
assert.equal(recordsData(prs, now, 'Nope').hero?.name, 'Bench press');
assert.equal(recordTemplatesFor(recordsData(prs, now, 'Nope'))[0].id, 'R1');

// Styles that have nothing to show are left out.
assert.ok(!recordTemplatesFor(one).some((t) => t.id === 'R3'));
assert.equal(recordTemplatesFor(r).length, RECORD_TEMPLATES.length);
const none = recordsData({}, now);
assert.equal(none.total, 0);
assert.equal(none.hero, null);
assert.equal(recordTemplatesFor(none).length, 0);

assert.equal(new Set(RECORD_TEMPLATES.map((t) => t.id)).size, 4);
assert.equal(recordsFileName(now), 'irritator-records-2026-12-16.png');
console.log('recordsCard ok');
