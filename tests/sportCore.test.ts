import assert from 'node:assert/strict';
import { clearHead, clearSport, emptyStore, flagHead, headFlagged, newProfile, normalizeProfile, normalizeStore, setProfile, SPORTS, KEEP_PAST } from '../src/sportCore';

// Empty and junk input give the default: no sport, today's app unchanged.
for (const bad of [undefined, null, 5, 'x', [], {}, { profile: 'x' }]) {
  const s = normalizeStore(bad);
  assert.equal(s.profile, null);
  assert.equal(s.event, null);
  assert.deepEqual(s.past, []);
}
// An unknown sport is ignored, not guessed.
assert.equal(normalizeProfile({ sport: 'curling' }), null);
assert.equal(normalizeStore({ profile: { sport: 'curling' } }).profile, null);

// Every sport gets a profile with only its own part, and class sports start as track only.
for (const sp of SPORTS) {
  const p = newProfile(sp, 99);
  assert.equal(p.sport, sp);
  assert.equal(p.since, 99);
  assert.equal(p.trackOnly, sp === 'combat' || sp === 'crossfit', sp);
  const own = { powerlifting: 'pl', bodybuilding: 'bb', running: 'run', crossfit: 'cf', combat: 'combat' }[sp] as keyof typeof p;
  for (const k of ['pl', 'bb', 'run', 'cf', 'combat'] as const) assert.equal(p[k] !== undefined, k === own, `${sp}.${k}`);
}

// A partial save merges over defaults and bad values are fixed.
const pl = normalizeProfile({ sport: 'powerlifting', level: 'pro', trackOnly: 'yes', pl: { method: 'wave', tmPct: 0.8, maxes: { squat: { kg: 180, reps: 1, date: '2026-12-01', src: 'log' }, bench: { kg: -5 }, deadlift: { kg: 9999 }, junk: { kg: 50 } } } })!;
assert.equal(pl.level, 'new');
assert.equal(pl.trackOnly, false);
assert.equal(pl.pl!.method, 'wave');
assert.equal(pl.pl!.tmPct, 0.9);
assert.deepEqual(Object.keys(pl.pl!.maxes), ['squat']);
assert.equal(pl.pl!.maxes.squat!.kg, 180);

// Running: a bad recent race is dropped, numbers are limited.
const run = normalizeProfile({ sport: 'running', run: { focus: 'half', weeklyKm: -4, longestKm: 9999, recent: { km: 0, sec: 100 } } })!;
assert.equal(run.run!.focus, 'half');
assert.equal(run.run!.weeklyKm, 0);
assert.equal(run.run!.longestKm, 250);
assert.equal(run.run!.recent, undefined);
const ok = normalizeProfile({ sport: 'running', run: { recent: { km: 10, sec: 3000, date: '2026-11-02' } } })!;
assert.deepEqual(ok.run!.recent, { km: 10, sec: 3000, date: '2026-11-02' });

// Combat class days: whole numbers 0 to 6, no repeats, sorted.
const cb = normalizeProfile({ sport: 'combat', combat: { style: 'sambo', classDays: [5, 1, 1, 9, -1, 2.5, 3], sparring: 'hard' } })!;
assert.equal(cb.combat!.style, 'other');
assert.deepEqual(cb.combat!.classDays, [1, 3, 5]);
assert.equal(cb.combat!.sparring, 'hard');

// CrossFit: the box programs for you unless you say otherwise.
assert.equal(normalizeProfile({ sport: 'crossfit', cf: {} })!.cf!.ownProgramming, false);

// An event with no sport is dropped; with a sport it is kept and cleaned.
const ev = { id: 'e1', name: 'State Champs', date: '2027-03-13', weightClass: { limitKg: 83, weighIn: '24h' }, goal: { kind: 'total', value: 500 } };
assert.equal(normalizeStore({ event: ev }).event, null);
const withSport = normalizeStore({ profile: { sport: 'powerlifting' }, event: ev });
assert.equal(withSport.event!.date, '2027-03-13');
assert.equal(withSport.event!.weightClass!.weighIn, '24h');
assert.equal(normalizeStore({ profile: { sport: 'powerlifting' }, event: { date: 'tomorrow' } }).event, null);

// Past events are limited to the last ten.
const past = Array.from({ length: 14 }, (_, i) => ({ event: { ...ev, id: `p${i}` }, result: 'ok' }));
const ps = normalizeStore({ past });
assert.equal(ps.past.length, KEEP_PAST);
assert.equal(ps.past[KEEP_PAST - 1].event.id, 'p13');

// Round trip through JSON gives the same store.
const store = setProfile(emptyStore(), pl);
assert.deepEqual(normalizeStore(JSON.parse(JSON.stringify(store))), store);

// Turning the sport off keeps past events and the safety record, and drops the profile and event.
const cleared = clearSport({ ...withSport, past: ps.past });
assert.equal(cleared.profile, null);
assert.equal(cleared.event, null);
assert.equal(cleared.past.length, KEEP_PAST);

// Head guard: flagged until a later "a doctor cleared me".
let g = emptyStore();
assert.equal(headFlagged(g), false);
g = flagHead(g, 100);
assert.equal(headFlagged(g), true);
g = clearHead(g, 200);
assert.equal(headFlagged(g), false);
g = flagHead(g, 300);
assert.equal(headFlagged(g), true);

console.log('sportCore ok');
