import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { makeBackup, parseBackup, type Parts } from '../src/backupCore';

const state = { days: [true, true, true, true, true, true, true], history: [{ date: '2026-12-14', result: 'done', at: 1 }], alarmAt: 123, dismissedAt: 5, checkedInAt: 6, clearedClosedAt: 8, leftHomeAt: 7, verify: { startAt: 1 }, streak: 3 };
const parts: Parts = {
  state, water: { drinks: [{ at: 1, ml: 250 }], weightKg: 70 }, food: { meals: [{ id: 'm1' }], fdcKey: 'secret' },
  starter: { log: [1, 2] }, plan: { goal: 'build' }, workouts: { sessions: { '2026-12-14': {} } },
  measure: { entries: { '2026-12-14': {} } }, challenges: { done: ['a'] }, bodyprefs: { units: 'lb' }, shop: { plans: { '2027-01': {} } }, sport: { profile: { sport: 'running' } }, sportlog: { entries: [{ id: 'a' }] },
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
  assert.deepEqual(back.parts.bodyprefs, parts.bodyprefs);
  assert.deepEqual(back.parts.shop, parts.shop);
  assert.deepEqual(back.parts.sport, parts.sport);
  assert.deepEqual(back.parts.sportlog, parts.sportlog);
  assert.deepEqual(back.parts.state.history, state.history);
  for (const k of ['alarmAt', 'dismissedAt', 'checkedInAt', 'clearedClosedAt', 'leftHomeAt']) assert.equal(back.parts.state[k], null);
  assert.equal(back.parts.state.streak, 3);
}

// An older backup with no body preferences still reads, with that part empty.
const legacy = JSON.parse(text);
delete legacy.bodyprefs;
const old = parseBackup(JSON.stringify(legacy));
assert.equal(old.ok && old.parts.bodyprefs, null);
delete legacy.shop;
const older = parseBackup(JSON.stringify(legacy));
assert.equal(older.ok && older.parts.shop, null);
delete legacy.sport;
delete legacy.sportlog;
const oldest = parseBackup(JSON.stringify(legacy));
assert.equal(oldest.ok && oldest.parts.sport, null);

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

const missing = [...used].filter((k) => !backedUp.has(k));
assert.deepEqual(missing, [], `Not in the backup: ${missing.join(', ')}`);
assert.ok(used.size >= 8, 'found the storage keys');

console.log('backup ok');
