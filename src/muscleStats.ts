// Muscles worked by a workout, sets per muscle this week, and a comparison with the last time. Pure, so it can be tested alone.
import { infoFor, MUSCLE_LABEL } from './exerciseInfo';
import type { Muscle } from './figure/mannequin';
import { libraryGroups, type LibGroup } from './planCore';
import { volumeSets, working, type ExLog, type Session, type Workouts, doneSets } from './workoutCore';

export type Bucket = 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Core';
export const BUCKETS: Bucket[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'];
const BUCKET_OF: Record<LibGroup, Bucket> = {
  chest: 'Chest', back: 'Back', lowerBack: 'Back', traps: 'Back', shoulders: 'Shoulders', rearDelts: 'Shoulders',
  biceps: 'Arms', triceps: 'Arms', forearms: 'Arms', quads: 'Legs', hamstrings: 'Legs', glutes: 'Legs', calves: 'Legs', abs: 'Core', obliques: 'Core',
};
const GROUP = new Map(libraryGroups().map(([n, g]) => [n.toLowerCase(), g]));
export const bucketOf = (name: string): Bucket | null => {
  const g = GROUP.get(name.toLowerCase());
  return g ? BUCKET_OF[g] : null;
};
/** About 10 to 20 hard sets a week per muscle is what most programs aim for. */
export const WEEK_MIN = 10;
export const WEEK_MAX = 20;

/** Sets that count for a muscle: done sets, without warm-ups. */
const countable = (e: ExLog) => volumeSets(doneSets(e)).filter((x) => x.reps > 0).length;

export function setsByBucket(exs: ExLog[]): Record<Bucket, number> {
  const out = { Chest: 0, Back: 0, Shoulders: 0, Arms: 0, Legs: 0, Core: 0 } as Record<Bucket, number>;
  for (const e of exs) {
    if (!e.done) continue;
    const b = bucketOf(e.name);
    if (b) out[b] += countable(e);
  }
  return out;
}

const dayNum = (ymd: string) => Math.round(new Date(`${ymd}T00:00:00`).getTime() / 86_400_000);

/** Sets per muscle over the last 7 days, today included. Pass today's session as `current` while it is still being logged. */
export function weekSets(w: Workouts, today: string, current?: Session): Record<Bucket, number> {
  const out = { Chest: 0, Back: 0, Shoulders: 0, Arms: 0, Legs: 0, Core: 0 } as Record<Bucket, number>;
  const t = dayNum(today);
  const all = { ...w.sessions, ...(current ? { [current.date]: current } : {}) };
  for (const s of Object.values(all)) {
    const d = t - dayNum(s.date);
    if (d < 0 || d > 6) continue;
    const c = setsByBucket(s.exercises);
    for (const b of BUCKETS) out[b] += c[b];
  }
  return out;
}

/** How hard each body part was worked: sets on the exercise's main muscles count in full, helper muscles count less. */
export function muscleLoad(exs: ExLog[]): { primary: Muscle[]; secondary: Muscle[]; rows: { muscle: Muscle; label: string; load: number }[] } {
  const load = new Map<Muscle, number>();
  for (const e of exs) {
    if (!e.done) continue;
    const n = countable(e);
    if (!n) continue;
    const info = infoFor(e.name);
    for (const m of info.primary) load.set(m, (load.get(m) ?? 0) + n);
    for (const m of info.secondary) load.set(m, (load.get(m) ?? 0) + n * 0.4);
  }
  const rows = [...load].map(([muscle, v]) => ({ muscle, label: MUSCLE_LABEL[muscle], load: v })).sort((a, b) => b.load - a.load);
  const max = rows[0]?.load ?? 0;
  return {
    rows,
    primary: rows.filter((r) => r.load >= max * 0.5).map((r) => r.muscle),
    secondary: rows.filter((r) => r.load < max * 0.5 && r.load >= max * 0.1).map((r) => r.muscle),
  };
}

/** What you planned to do in a workout, before doing it: the muscles its exercises work. */
export function plannedMuscles(exs: ExLog[]): { primary: Muscle[]; secondary: Muscle[] } {
  const p = new Set<Muscle>();
  const q = new Set<Muscle>();
  for (const e of exs) {
    const i = infoFor(e.name);
    i.primary.forEach((m) => p.add(m));
    i.secondary.forEach((m) => q.add(m));
  }
  return { primary: [...p], secondary: [...q].filter((m) => !p.has(m)) };
}

export const volumeOf = (exs: ExLog[]) => Math.round(exs.filter((e) => e.done).reduce((a, e) => a + volumeSets(doneSets(e)).reduce((b, x) => b + x.kg * x.reps, 0), 0));
export const setCount = (exs: ExLog[]) => exs.filter((e) => e.done).reduce((a, e) => a + countable(e), 0);

export type Compare = { title: string; date: string; volumePct: number | null; minutes: number | null; lifts: { name: string; kg: number; diffKg: number }[] };
const bestKg = (e: ExLog) => working(doneSets(e)).reduce((a, x) => Math.max(a, x.kg), 0);

/** Today's workout against the last finished workout with the same title. Null when there is none. */
export function compareLast(w: Workouts, s: Session): Compare | null {
  const prev = Object.values(w.sessions).filter((x) => x.finishedAt && x.date < s.date && x.title === s.title).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!prev) return null;
  const v1 = volumeOf(s.exercises);
  const v0 = volumeOf(prev.exercises);
  const mins = (x: Session) => (x.startedAt && x.finishedAt ? Math.round((x.finishedAt - x.startedAt) / 60_000) : null);
  const m1 = mins(s);
  const m0 = mins(prev);
  const lifts: Compare['lifts'] = [];
  for (const e of s.exercises) {
    if (!e.done) continue;
    const o = prev.exercises.find((x) => x.name === e.name && x.done);
    const kg = bestKg(e);
    if (o && kg > 0) lifts.push({ name: e.name, kg, diffKg: Math.round((kg - bestKg(o)) * 100) / 100 });
  }
  lifts.sort((a, b) => Math.abs(b.diffKg) - Math.abs(a.diffKg));
  return { title: s.title, date: prev.date, volumePct: v0 > 0 && v1 > 0 ? Math.round(((v1 - v0) / v0) * 100) : null, minutes: m1 != null && m0 != null ? m1 - m0 : null, lifts: lifts.slice(0, 2) };
}
