import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { makeBackup, parseBackup, type Parts } from '../src/backupCore';

const state = { days: [true, true, true, true, true, true, true], history: [{ date: '2026-12-14', result: 'done', at: 1 }], alarmAt: 123, dismissedAt: 5, checkedInAt: 6, clearedClosedAt: 8, leftHomeAt: 7, verify: { startAt: 1 }, streak: 3 };
const parts: Parts = {
  state, water: { drinks: [{ at: 1, ml: 250 }], weightKg: 70 }, food: { meals: [{ id: 'm1' }], fdcKey: 'secret' },
  starter: { log: [1, 2] }, plan: { goal: 'build' }, workouts: { sessions: { '2026-12-14': {} } },
  measure: { entries: { '2026-12-14': {} } }, challenges: { done: ['a'] },
};

// Round trip: every part comes back, the USDA key is left out, and moment-only fields are cleared.
const text = makeBackup(parts, 1000);
assert.equal(text.includes('secret'), false);
const back = parseBackup(`Here is my backup:\n${text}\nthanks`);
assert.equal(back.ok, true);
if (back.ok) {
  assert.equal(back.at, 1000);
  assert.deepEqual(back.parts.water, parts.water);
  assert.deepEqual(back.parts.food, { meals: [{ id: 'm1' }] });
  assert.deepEqual(back.parts.starter, parts.starter);
  assert.deepEqual(back.parts.plan, parts.plan);
  assert.deepEqual(back.parts.workouts, parts.workouts);
  assert.deepEqual(back.parts.measure, parts.measure);
  assert.deepEqual(back.parts.challenges, parts.challenges);
  assert.deepEqual(back.parts.state.history, state.history);
  for (const k of ['alarmAt', 'dismissedAt', 'checkedInAt', 'clearedClosedAt', 'leftHomeAt', 'verify']) assert.equal(back.parts.state[k], null);
  assert.equal(back.parts.state.streak, 3);
}

// Bad input is refused with a message.
for (const bad of ['', 'hello', '{not json}', JSON.stringify({ app: 'other' }), JSON.stringify({ app: 'irritator', v: 99, at: 1 })]) {
  assert.equal(parseBackup(bad).ok, false, bad);
}

// Every saved storage key in the app must be in the backup. Walks src/ and App.tsx for keys like irritator.x.v1
// and checks them against the KEYS list in src/backup.ts.
const files: string[] = ['App.tsx'];
const walk = (d: string) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(f)) files.push(p);
  }
};
walk('src');
const used = new Set<string>();
for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/irritator\.[a-zA-Z]+\.v\d+/g)) used.add(m[0]);
const backedUp = new Set(readFileSync('src/backup.ts', 'utf8').match(/irritator\.[a-zA-Z]+\.v\d+/g));

// Known gap, fixed in Batch 2 of docs/fix-plan.md (body preferences are not in backups). Remove it from this list then.
const KNOWN_MISSING = new Set(['irritator.bodyprefs.v1']);
const missing = [...used].filter((k) => !backedUp.has(k) && !KNOWN_MISSING.has(k));
assert.deepEqual(missing, [], `Not in the backup: ${missing.join(', ')}`);
for (const k of KNOWN_MISSING) assert.equal(backedUp.has(k), false, `${k} is now backed up: remove it from KNOWN_MISSING`);
assert.ok(used.size >= 8, 'found the storage keys');

console.log('backup ok');
