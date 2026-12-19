import assert from 'node:assert/strict';
import { generateWod, pool } from '../src/wodGenCore';
import { KITS, moveByName } from '../src/wodCore';
import type { WodEntry } from '../src/sportLogCore';

const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
const scales = ['beginner', 'intermediate', 'rx'] as const;
for (let n = 0; n < 120; n++) {
  for (const scale of scales) {
    for (const kit of [[], ['dumbbell'], ['barbell', 'pullupbar', 'box'], [...KITS]] as typeof KITS[]) {
      for (const flag of [{}, { minor: true }, { heart: true }]) {
        const w = generateWod({ date: day(n), scale, kit, ...flag });
        assert.ok(w.moves.length >= 2, 'at least two movements');
        assert.ok(w.capMin >= 6 && w.capMin <= 20);
        for (const m of w.moves) {
          const mv = moveByName(m.name)!;
          assert.ok(mv, m.name);
          if (scale === 'beginner') assert.equal(mv.skill, 'basic', `${m.name} is not for a beginner`);
          if (Object.keys(flag).length) assert.notEqual(mv.skill, 'adv', `${m.name} is not for under 18 or a heart condition`);
          assert.ok(mv.kit.length === 0 || mv.kit.some((k) => kit.includes(k)), `${m.name} needs kit the person does not have`);
          assert.ok(m.reps! >= mv.reps[0] && m.reps! <= mv.reps[1]);
          assert.equal(m.kg, undefined); // never prescribes a load
        }
        assert.deepEqual(w, generateWod({ date: day(n), scale, kit, ...flag })); // same day, same workout
      }
    }
  }
}
// Different days differ sometimes
assert.ok(new Set(Array.from({ length: 30 }, (_, n) => generateWod({ date: day(n), scale: 'intermediate', kit: [...KITS] }).moves.map((m) => m.name).join())).size > 10);
// Recent movements rest
const recent: WodEntry[] = [{ id: 'x', t: 'wod', date: day(9), at: 1, minutes: 10, src: 'manual', format: 'amrap', moves: [{ name: 'Burpee' }, { name: 'Air squat' }], score: { kind: 'none' }, rx: true }];
const p = pool({ date: day(10), scale: 'beginner', kit: [], recent }).map((m) => m.name);
assert.ok(!p.includes('Burpee') && !p.includes('Air squat'));
console.log('wodGen ok');
