import assert from 'node:assert/strict';
import { cardData, clampOffset, durationText, kgText, palette, placeDy, statItems, SHOW_ALL, TEMPLATES, templatesFor } from '../src/shareCardCore';
import type { Session } from '../src/workoutCore';

const set = (reps: number, kg: number) => ({ reps, kg, ok: true });
const s: Session = {
  date: '2026-12-07', title: 'Push', finishedAt: 1_000_000 + 96 * 60_000, startedAt: 1_000_000,
  newPRs: ['Bench press: 62.5 kg × 8'],
  exercises: [{ name: 'Bench press', dose: '', planned: true, done: true, sets: [set(8, 60), set(8, 62.5)] }],
};

const d = cardData(s);
assert.equal(d.title, 'Push');
assert.equal(d.dateLong, 'Monday, December 7');
assert.equal(d.dateShort, 'Dec 7');
assert.equal(d.minutes, 96);
assert.equal(d.kg, 980);
assert.deepEqual(d.pr, { name: 'Bench press', value: '62.5 kg × 8' });
assert.equal(d.records, 1);
assert.equal(d.buckets.length, 6);

assert.equal(kgText(4198), '4,198');
assert.equal(kgText(980), '980');
assert.equal(durationText(96), '1h 36m');
assert.equal(durationText(61), '1h 01m');
assert.equal(durationText(45), '45 min');

assert.equal(statItems(d, SHOW_ALL).length, 3);
assert.deepEqual(statItems(d, { ...SHOW_ALL, kg: false }).map((x) => x.label), ['Sets', 'Minutes']);
assert.equal(statItems({ ...d, minutes: null }, SHOW_ALL).length, 2);

// The record badge only shows when a record was set.
assert.ok(templatesFor(d, 'stats').some((t) => t.id === 'T5'));
assert.ok(!templatesFor({ ...d, pr: null }, 'stats').some((t) => t.id === 'T5'));
assert.equal(TEMPLATES.length, 27);
assert.equal(TEMPLATES.filter((t) => t.group === 'stats').length, 6);
assert.equal(TEMPLATES.filter((t) => t.group === 'art').length, 21);
assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, 27);

// Position presets and dragging.
const t1 = TEMPLATES[0];
assert.ok(placeDy(t1, 'top') < placeDy(t1, 'middle'));
assert.ok(placeDy(t1, 'middle') < placeDy(t1, 'bottom') + 1);
const c = clampOffset(999, -999, 560, 693);
assert.equal(c.dx, 140);
assert.equal(c.dy, -500);
assert.equal(clampOffset(10, 20, 340, 693).dy, 20);

assert.notEqual(palette('yellow').ink, palette('yellow').accent);
console.log('shareCard ok');
