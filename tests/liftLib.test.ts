import assert from 'node:assert/strict';
import { liftIdOf } from '../src/liftIdCore';
import { defaultInput, libraryInfo, makePlan, type PlanInput } from '../src/planCore';
import { guideNames } from '../src/exerciseInfo';

// Names are unique (they are the ids for history) and every entry has a group.
const lib = libraryInfo();
const seen = new Set<string>();
for (const e of lib) {
  assert.equal(seen.has(e.name.toLowerCase()), false, `duplicate: ${e.name}`);
  seen.add(e.name.toLowerCase());
  assert.ok(e.group, e.name);
}

// The sport-only lifts exist and are tagged.
const tagged = lib.filter((e) => e.tag);
assert.ok(tagged.length >= 35, 'about 40 sport entries');
for (const n of ['Back squat', 'Deadlift', 'Overhead press', 'Hack squat', 'Pendlay row']) assert.ok(tagged.some((e) => e.name === n), n);
assert.ok(lib.find((e) => e.name === 'Bench press')!.tag === undefined, 'old entries are not tagged');

// With no sport set, no plan ever contains a tagged entry. (The old and new engine also gave byte-identical plans for 1,296 inputs when this was added.)
const tags = new Set(tagged.map((e) => e.name));
let n = 0;
for (const equipment of ['gym', 'dumbbells', 'none'] as const)
  for (const split of ['auto', 'full', 'ul', 'ppl', 'bodypart', 'mix'] as const)
    for (const experience of ['new', 'some', 'experienced'] as const)
      for (const style of ['strength', 'size', 'fitness'] as const) {
        const i: PlanInput = { ...defaultInput, goal: 'build', experience, trainDays: [1, 2, 4, 5], equipment, minutes: 75, split, style, small: true };
        for (const d of makePlan(i).days) for (const l of d.lines) { assert.equal(tags.has(l.name), false, `${l.name} in a general plan`); n++; }
      }
assert.ok(n > 1000);

// With a sport on, they may be picked (gym only).
const withSport = makePlan({ ...defaultInput, goal: 'build', experience: 'experienced', trainDays: [1, 2, 4, 5], equipment: 'gym', minutes: 90, split: 'bodypart', style: 'strength', sport: { id: 'powerlifting' } });
assert.ok(withSport.days.some((d) => d.lines.length > 0));
// Equipment and joints are still respected: a bad-knees lifter gets no knee-flagged lift.
const knees = makePlan({ ...defaultInput, goal: 'build', experience: 'some', trainDays: [1, 3, 5], equipment: 'gym', minutes: 75, avoid: ['knees'], sport: { id: 'bodybuilding' } });
for (const d of knees.days) for (const l of d.lines) { const e = lib.find((x) => x.name === l.name); if (e) assert.equal(e.avoid.includes('knees'), false, l.name); }

// Lift ids: the same lift under its usual names; variants are not the main lift.
const id = liftIdOf;
for (const nm of ['Squat', 'Back squat', 'Squat (Barbell)', 'High-bar squat', 'barbell squat']) assert.equal(id(nm), 'squat', nm);
for (const nm of ['Bench press', 'Barbell bench press', 'Flat bench press (Barbell)']) assert.equal(id(nm), 'bench', nm);
for (const nm of ['Deadlift', 'Conventional deadlift', 'Deadlift (Barbell)']) assert.equal(id(nm), 'deadlift', nm);
assert.equal(id('Overhead press'), 'press');
assert.equal(id('Front squat'), 'frontSquat');
assert.equal(id('Power clean'), 'clean');
for (const nm of ['Romanian deadlift', 'Sumo deadlift', 'Split squat', 'Goblet squat', 'Pause squat', 'Close-grip bench press', 'Incline bench press', 'Dumbbell bench press', 'Trap bar deadlift', 'Bulgarian split squat', '']) assert.equal(id(nm), null, nm);

// The main lifts have their own how-to guide.
const guides = new Set(guideNames());
for (const nm of ['Back squat', 'Front squat', 'Deadlift', 'Sumo deadlift', 'Trap bar deadlift', 'Overhead press', 'Close-grip bench press', 'Pendlay row']) assert.ok(guides.has(nm), nm);

console.log('liftLib ok');
