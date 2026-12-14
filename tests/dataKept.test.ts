import assert from 'node:assert/strict';
import { addEntry } from '../src/progressCore';
import { finish } from '../src/workoutCore';
import { keepRecent, FOOD_KEEP_DAYS, WATER_KEEP_DAYS } from '../src/retain';
import { withoutLastDrink, waterDefaults } from '../src/waterCore';
import { dedupeGyms, uniqueGymLabel, distanceM } from '../src/gymCore';
import { newId } from '../src/id';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 14, 12).getTime();

// History: an entry 400 days old is kept when a new one is added (it used to be dropped after 120 days).
let h = addEntry([], NOW - 400 * DAY, 'done', NOW);
h = addEntry(h, NOW, 'done', NOW);
assert.equal(h.length, 2);
assert.equal(h[0].date < h[1].date, true);
// Still one entry per day: a later result replaces the earlier one.
h = addEntry(h, NOW, 'skipped', NOW);
assert.equal(h.length, 2);
assert.equal(h[1].result, 'skipped');
// 1000 days of history stays intact.
let long: ReturnType<typeof addEntry> = [];
for (let i = 1000; i >= 0; i--) long = addEntry(long, NOW - i * DAY, 'done', NOW);
assert.equal(long.length, 1001);

// Workouts: 200 sessions are all kept, and records stay.
let w = { sessions: {}, prs: {} } as never as Parameters<typeof finish>[0];
for (let i = 200; i >= 0; i--) {
  const d = new Date(NOW - i * DAY);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  w = finish(w, { date, exercises: [] } as never, NOW);
}
assert.equal(Object.keys(w.sessions).length, 201);

// Food and drinks: kept for a year, older dropped.
const items = [{ t: NOW - 400 * DAY }, { t: NOW - 364 * DAY }, { t: NOW - 30 * DAY }, { t: NOW }];
assert.equal(FOOD_KEEP_DAYS, 365);
assert.equal(WATER_KEEP_DAYS, 365);
assert.equal(keepRecent(items, NOW, 365).length, 3);
assert.equal(keepRecent(items, NOW, 14).length, 1);

// Undo removes only the last drink, even when another has the same time and size.
const t0 = NOW;
const water = { ...waterDefaults, drinks: [{ t: t0 - 3_600_000, ml: 250 }, { t: t0, ml: 250 }, { t: t0, ml: 250 }] };
const after = withoutLastDrink(water, t0 + 1000);
assert.equal(after.drinks.length, 2);
assert.equal(withoutLastDrink({ ...water, drinks: [] }, t0).drinks.length, 0);
// Yesterday's drinks are never undone.
const old = { ...waterDefaults, drinks: [{ t: t0 - 2 * DAY, ml: 250 }] };
assert.equal(withoutLastDrink(old, t0).drinks.length, 1);

// Gyms: same name and place is one gym; same name in two places stays two; different names stay.
const g = (id: string, label: string, lat: number, lng: number) => ({ id, label, lat, lng });
const a = g('a', 'My gym', 27.7, 85.3);
const aNear = g('b', ' my gym ', 27.70002, 85.30002); // a couple of meters away
const far = g('c', 'My gym', 27.75, 85.35); // several km away
const other = g('d', 'Iron House', 27.7, 85.3);
assert.ok(distanceM(a, aNear) < 50);
assert.deepEqual(dedupeGyms([a, aNear, far, other]).map((x) => x.id), ['a', 'c', 'd']);
assert.deepEqual(dedupeGyms([]).length, 0);
// Running it again changes nothing.
assert.deepEqual(dedupeGyms(dedupeGyms([a, aNear, far])).map((x) => x.id), ['a', 'c']);
// Unnamed gyms get numbered names.
assert.equal(uniqueGymLabel([]), 'My gym');
assert.equal(uniqueGymLabel([{ label: 'My gym' }]), 'My gym 2');
assert.equal(uniqueGymLabel([{ label: 'My gym' }, { label: 'my gym 2' }]), 'My gym 3');
assert.equal(uniqueGymLabel([{ label: 'Iron House' }]), 'My gym');

// Ids: many made in the same millisecond are all different, and keep their prefix.
const ids = new Set(Array.from({ length: 5000 }, () => newId('m')));
assert.equal(ids.size, 5000);
assert.ok([...ids].every((x) => x.startsWith('m')));

console.log('dataKept ok');
