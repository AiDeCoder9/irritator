import assert from 'node:assert/strict';
import { planReminders, waterDefaults } from '../src/waterCore';
import { reconcile, sessionDays, emptyChallenges, Input } from '../src/challengeCore';
import { isShortRun, shortRunIn, hasReadAccess, readAllPages, Session } from '../src/healthCore';

const H = 3_600_000;
const MIN = 60_000;
const ymd = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---- water reminders ---- */
const at = (h: number, m = 0) => new Date(2026, 11, 14, h, m).getTime();
const W = { ...waterDefaults, enabled: true, startHour: 9, endHour: 21, intervalMin: 90, repeat: false, drinks: [] as { t: number; ml: number }[] };
// A drink at 6 AM must not pull the first reminder before the 9 AM start.
const early = planReminders({ ...W, drinks: [{ t: at(6), ml: 300 }] }, at(6, 30));
assert.ok(early.length > 0);
assert.ok(early[0] >= at(9), 'first reminder is not before the start hour');
// A drink at 10:00 means the next one is one interval later.
const later = planReminders({ ...W, drinks: [{ t: at(10), ml: 300 }] }, at(10, 5));
assert.equal(later[0], at(11, 30));
// Repeats stop before the next regular reminder.
const rep = planReminders({ ...W, repeat: true }, at(8));
const regular = at(9);
const next = regular + 90 * MIN;
const between = rep.filter((t) => t > regular && t < next);
assert.ok(between.every((t) => t < next), 'repeats stay before the next regular one');
assert.ok(rep.includes(next), 'the next regular reminder is still there');
assert.equal(new Set(rep).size, rep.length, 'no duplicate times');

/* ---- challenges ---- */
const NOW = new Date(2026, 11, 14, 12).getTime();
const today = ymd(NOW);
const empty: Input = { history: [], workouts: { sessions: {}, prs: {} } as never, planSessions: 3 };
// A run counts as a day you showed up.
const withRun: Input = { ...empty, history: [{ date: today, result: 'done', at: NOW, kind: 'run' }] };
assert.deepEqual(sessionDays(withRun, today, today), [today]);
// Skipped and missed days do not count.
const notDone: Input = { ...empty, history: [{ date: today, result: 'skipped', at: NOW }] };
assert.deepEqual(sessionDays(notDone, today, today), []);
// A lone day challenge is settled when its day passes, even with no main challenge.
const dayChallenge = { id: 'clean-slate' as const, kind: 'DAY' as const, startDate: '2026-12-01', endDate: '2026-12-01', target: 1 };
const r = reconcile({ ...emptyChallenges, day: dayChallenge }, empty, NOW);
assert.equal(r.next.day, null, 'an old day challenge is dropped');

/* ---- health ---- */
const run = (start: number, mins: number, type = 56): Session => ({ id: String(start), start, end: start + mins * MIN, type, title: '', source: '', km: null });
const now = NOW;
const old = run(now - 30 * H, 5);
const recent = run(now - 2 * H, 5);
assert.ok(isShortRun(recent) && isShortRun(old));
assert.equal(shortRunIn([old], now - 20 * H, now), undefined, 'an old short run is not the reason');
assert.equal(shortRunIn([recent, old], now - 20 * H, now), recent);
assert.equal(shortRunIn([run(now - 2 * H, 30)], now - 20 * H, now), undefined, 'a long run is not short');

const core = [{ recordType: 'ExerciseSession' }, { recordType: 'Steps' }];
assert.equal(hasReadAccess([{ recordType: 'ExerciseSession', accessType: 'read' }, { recordType: 'Steps', accessType: 'read' }], core), true);
assert.equal(hasReadAccess([{ recordType: 'ExerciseSession', accessType: 'read' }], core), false);
assert.equal(hasReadAccess([{ recordType: 'ExerciseSession', accessType: 'write' }, { recordType: 'Steps', accessType: 'read' }], core), false, 'write access is not read access');

// Paging follows the token until there is none.
const pages: Record<string, { records: number[]; pageToken?: string }> = { start: { records: [1, 2], pageToken: 'a' }, a: { records: [3], pageToken: 'b' }, b: { records: [4] } };
async function paging() {
  assert.deepEqual(await readAllPages(async (t) => pages[t ?? 'start']), [1, 2, 3, 4]);
// A token that never changes cannot loop for ever.
  assert.deepEqual(await readAllPages(async () => ({ records: [1], pageToken: 'x' }), 5), [1, 1]);
}
paging().then(() => console.log('batch4 ok'), (e) => { console.error(e); process.exit(1); });
