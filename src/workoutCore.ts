/** Pure logic for logging workouts and personal records. No storage and no React. */
import { defaultRest } from './exercisePick';
import { splitCircuit } from './circuitCore';
import { isTimed } from './timerCore';
import { liftIdOf } from './liftIdCore';
import { strengthMode, strengthSuggest } from './plCore';
import { sessionScore, stallOf } from './stall';
import type { DayPlan } from './planCore';

/**
 * The app works out warm-up and drop sets from the weights and the time between sets. A type set by hand always wins:
 * 'normal' forces a plain working set. 'failure' is kept only so old logs still open; it counts as a normal set.
 */
export type SetType = 'warmup' | 'failure' | 'drop' | 'normal';
export const SET_TYPES: [SetType, string][] = [['normal', 'Normal set'], ['warmup', 'Warm-up'], ['drop', 'Drop set']];
/** How many more reps you could have done on the last set. Stored as an RPE number so the suggestions can use it. */
export type Effort = 0 | 2 | 4 | 5;
export const EFFORTS: { v: Effort; big: string; small: string; rpe: number }[] = [
  { v: 0, big: '0', small: 'Nothing left', rpe: 10 },
  { v: 2, big: '1–2', small: 'Hard', rpe: 8.5 },
  { v: 4, big: '3–4', small: 'Solid', rpe: 6.5 },
  { v: 5, big: '5+', small: 'Easy', rpe: 5 },
];
export type SetLog = { reps: number; kg: number; type?: SetType; rpe?: number; /** Ticked as finished. */ ok?: boolean; /** When it was ticked, in ms. Used to spot drop sets. */ at?: number };
export type SetKind = 'warmup' | 'drop' | 'normal';

/** Warm-up if it is light (at most 75 percent of the top weight) and comes before the first heavy set (90 percent or more). */
const WARM_MAX = 0.75;
const WORK_MIN = 0.9;
/** Drop if the weight fell by at least 10 percent and the set was ticked less than 45 seconds after the one before. */
const DROP_RATIO = 0.9;
const DROP_GAP_MS = 45_000;

/** The kind of each set, worked out from the weights and times. Manual types win. */
export function kindsOf(sets: SetLog[]): SetKind[] {
  const top = Math.max(0, ...sets.filter((x) => x.type !== 'warmup' && x.type !== 'drop').map((x) => x.kg));
  const firstWork = sets.findIndex((x) => x.type !== 'warmup' && top > 0 && x.kg >= WORK_MIN * top);
  const out: SetKind[] = [];
  sets.forEach((x, i) => {
    if (x.type === 'warmup') return out.push('warmup');
    if (x.type === 'drop') return out.push('drop');
    if (x.type === 'normal' || x.type === 'failure') return out.push('normal');
    if (top > 0 && x.kg > 0 && x.kg <= WARM_MAX * top && firstWork > i) return out.push('warmup');
    const p = sets[i - 1];
    if (i > 0 && p && out[i - 1] !== 'warmup' && p.kg > 0 && x.kg > 0 && x.kg <= DROP_RATIO * p.kg && x.at != null && p.at != null && x.at - p.at >= 0 && x.at - p.at < DROP_GAP_MS) return out.push('drop');
    out.push('normal');
  });
  return out;
}
/** Sets that count for records, suggestions and charts: no warm-ups, no drop sets. */
export const working = (sets: SetLog[]) => {
  const k = kindsOf(sets);
  return sets.filter((_, i) => k[i] === 'normal');
};
/** Everything but warm-ups: what counts toward volume. */
export const volumeSets = (sets: SetLog[]) => {
  const k = kindsOf(sets);
  return sets.filter((_, i) => k[i] !== 'warmup');
};
export type ExLog = { name: string; dose: string; planned: boolean; done: boolean; sets: SetLog[]; /** Part of today's core circuit. */ circuit?: boolean; /** The weights suggested from your last sessions, and why. */ target?: { kgs: number[]; reps?: number[]; why: string }; /** The planned exercise this one replaced. */ swappedFrom?: string; note?: string; /** Linked with its neighbours: done in turn, round by round. */ ss?: string; /** How many more reps you could have done on the last set. */ effort?: Effort };
export type Session = { date: string; title: string; exercises: ExLog[]; finishedAt: number | null; newPRs: string[]; /** When you pressed Start workout. */ startedAt?: number; /** Core circuit rounds finished so far. */ rounds?: number; /** Body weight in kg before and after training. */ bodyBefore?: number; bodyAfter?: number; /** A note on the whole workout. */ note?: string };
/** The sets that were really done: the ticked ones, or all of them when nothing was ticked (an old or "did all of it" log). */
export const doneSets = (e: ExLog): SetLog[] => (e.sets.some((x) => x.ok) ? e.sets.filter((x) => x.ok) : e.sets);
/** Every set ticked. */
export const complete = (e: ExLog) => e.sets.length > 0 && e.sets.every((x) => x.ok);
export type PR = { kg: number; reps: number; date: string };
/** A gym visit that has started. Today shows the workout while it lasts. */
export type Visit = { at: number; gymId: string | null; left: boolean };
export type Workouts = { sessions: Record<string, Session>; prs: Record<string, PR>; visit?: Visit | null; /** Rest in seconds after a set, chosen per exercise. */ rest?: Record<string, number>; /** One rest time for every exercise that has none of its own. Missing means automatic. */ restDefault?: number; /** Bar and plate set for the plate line. */ plates?: { unit: 'kg' | 'lb'; bar: number } };

export const emptyWorkouts: Workouts = { sessions: {}, prs: {}, visit: null };

export const VISIT_MAX_H = 4;
/** The visit that is on now, or null once it ended, you left, or four hours passed. */
export const activeVisit = (w: Workouts, now: number): Visit | null => (w.visit && !w.visit.left && now - w.visit.at < VISIT_MAX_H * 3_600_000 ? w.visit : null);
export const startVisit = (w: Workouts, at: number, gymId: string | null): Workouts => (w.visit && Math.abs(w.visit.at - at) < 60_000 ? w : { ...w, visit: { at, gymId, left: false } });
export const endVisit = (w: Workouts): Workouts => (w.visit && !w.visit.left ? { ...w, visit: { ...w.visit, left: true } } : w);

/** "3 × 8–12" gives 3 sets of 8. "2 × 20–30 seconds" gives 2 sets of 20. */
export function parseDose(dose: string): { sets: number; reps: number } {
  const m = dose.match(/(\d+)\s*×\s*(\d+)/);
  return m ? { sets: Number(m[1]), reps: Number(m[2]) } : { sets: 3, reps: 10 };
}

/** "3 × 8–12" gives 8 to 12 reps. "3 × 8" gives 8 to 8. */
export function repRange(dose: string): { min: number; max: number } {
  const m = dose.match(/×\s*(\d+)(?:\s*[–-]\s*(\d+))?/);
  return m ? { min: Number(m[1]), max: Number(m[2] ?? m[1]) } : { min: 8, max: 12 };
}

const tidy = (kg: number) => Math.round(kg * 100) / 100;
/**
 * Weights that exist: dumbbells, machine stacks and barbells with the smallest pair of plates all move in 2.5 kg
 * from 10 kg up. Lighter dumbbells move in 0.5 kg. So 16.25 kg never comes out of a suggestion.
 */
export const gridKg = (kg: number) => (kg >= 10 ? 2.5 : 0.5);
/** The nearest real weight. A weight halfway between two goes to the lighter one. */
export const snapKg = (kg: number): number => {
  if (!(kg > 0)) return 0;
  const g = gridKg(kg);
  return tidy(Math.max(g, Math.ceil(kg / g - 0.5 - 1e-9) * g));
};
/** A weight the person logged. Whole and half kilos are kept as they are, since some dumbbells go up by 1 kg. Others are snapped. */
export const realKg = (kg: number) => (kg > 0 && Number.isInteger(kg * 2) ? kg : snapKg(kg));
const stepFor = (kg: number) => {
  const g = gridKg(kg);
  return Math.max(g, Math.round((kg * 0.05) / g) * g);
};

/**
 * Double progression: do every set at the top of the rep range, then add weight. Two bad sessions in a row
 * (most sets below the bottom of the range) lowers it a little. Each set keeps its own weight, so pyramids stay.
 * Uses only logged sessions before `before`, so today's draft never changes today's target.
 */
export function suggestFor(w: Workouts, name: string, dose: string, before?: string): { kgs: number[]; reps?: number[]; why: string } | null {
  if (isTimed(name, dose)) return null;
  // Powerlifting mode: the main lifts follow the strength rules (see plCore.ts). Anything else, or no answer, uses the general rule below.
  const sm = strengthMode();
  const lift = sm ? liftIdOf(name) : null;
  if (sm && lift) {
    const r = strengthSuggest(historyOf(w, name, 40).filter((h) => !before || h.date < before).slice(0, 3), dose, lift, sm, snapKg, realKg);
    if (r) return r;
  }
  const hist = historyOf(w, name, 40).filter((h) => !before || h.date < before).slice(0, 2);
  const last = hist[0]?.sets;
  if (!last || !last.some((x) => x.kg > 0)) return null;
  const { min, max } = repRange(dose);
  const poor = (sets: SetLog[]) => sets.filter((x) => x.reps < min).length * 2 >= sets.length;
  const rpes = last.filter((x) => x.rpe).map((x) => x.rpe as number);
  const maxed = rpes.length > 0 && rpes.reduce((a, b) => a + b, 0) / rpes.length >= 9.5;
  const sameReps = last.map((x) => Math.min(max, Math.max(min, x.reps)));
  const oneMore = last.map((x) => Math.min(max, Math.max(min, x.reps + 1)));
  if (last.every((x) => x.reps >= max) && maxed) return { kgs: last.map((x) => realKg(x.kg)), reps: sameReps, why: `You hit ${max} reps, but it felt like your limit. Stay at this weight once more.` };
  if (last.every((x) => x.reps >= max)) return { kgs: last.map((x) => (x.kg > 0 ? snapKg(realKg(x.kg) + stepFor(x.kg)) : 0)), reps: last.map(() => min), why: `You did ${max} reps on every set last time. Go a little heavier.` };
  if (poor(last) && hist[1] && poor(hist[1].sets)) return { kgs: last.map((x) => (x.kg > 0 ? snapKg(Math.max(0, realKg(x.kg) - stepFor(x.kg))) : 0)), reps: last.map(() => min), why: 'The reps came up short twice. Take a little off and build back up.' };
  // Stuck for three sessions: take a little off now, and build back up.
  const chrono = historyOf(w, name, 40).filter((h) => !before || h.date < before).reverse().map((h) => sessionScore(h.sets));
  if (stallOf(chrono) === 3 && last.some((x) => x.kg > 0)) return { kgs: last.map((x) => snapKg(x.kg * 0.9)), reps: last.map(() => min), why: 'No progress for three sessions. Take 10% off, then build back up.' };
  return { kgs: last.map((x) => realKg(x.kg)), reps: oneMore, why: `Same weight as last time. Try one more rep on each set, up to ${max}. At ${max} on every set, add weight.` };
}

const setsFor = (dose: string, target: { kgs: number[]; reps?: number[] } | null): SetLog[] => {
  const { sets, reps } = parseDose(dose);
  return Array.from({ length: sets }, (_, k) => ({ reps: target?.reps ? (target.reps[k] ?? target.reps[target.reps.length - 1] ?? reps) : reps, kg: target ? (target.kgs[k] ?? target.kgs[target.kgs.length - 1] ?? 0) : 0 }));
};

const defaultSets = (dose: string): SetLog[] => {
  const { sets, reps } = parseDose(dose);
  return Array.from({ length: sets }, () => ({ reps, kg: 0 }));
};

/** The workout for a date, from the plan's day. Rest days start empty so extras can still be logged. */
export function startSession(date: string, day: DayPlan | null | undefined, w?: Workouts): Session {
  const planned = day && day.kind !== 'rest' ? day.lines : [];
  const { main, core, rounds } = splitCircuit(planned);
  return {
    date,
    title: day && day.kind !== 'rest' ? day.title : 'Extra training',
    exercises: [
      ...main.map((l) => {
        const target = w ? suggestFor(w, l.name, l.dose, date) : null;
        return { name: l.name, dose: l.dose, planned: true, done: false, sets: setsFor(l.dose, target), ...(target ? { target } : {}) };
      }),
      // One set per round, each with the reps or seconds for a single round.
      ...core.map((l) => ({ name: l.name, dose: l.dose, planned: true, done: false, circuit: true, sets: Array.from({ length: rounds }, () => ({ reps: parseDose(l.dose).reps, kg: 0 })) })),
    ],
    rounds: 0,
    finishedAt: null,
    newPRs: [],
  };
}

/** Today's unfinished workout follows the plan if it was edited after the session began. Logged work is kept. */
export function syncWithPlan(s: Session, day: DayPlan | null | undefined, w?: Workouts): Session {
  if (s.finishedAt != null) return s;
  const fresh = startSession(s.date, day, w);
  const key = (n: string) => n.toLowerCase();
  const old = new Map(s.exercises.map((e) => [key(e.name), e]));
  // An exercise you swapped in takes the place of the one it replaced.
  const swaps = new Map(s.exercises.filter((e) => e.swappedFrom).map((e) => [key(e.swappedFrom as string), e]));
  const used = new Set<string>();
  const exercises = fresh.exercises.map((f) => {
    const sw = swaps.get(key(f.name));
    if (sw) {
      used.add(key(sw.name));
      used.add(key(f.name));
      return { ...sw, dose: f.dose, planned: true, circuit: f.circuit };
    }
    const o = old.get(key(f.name));
    if (!o) return f;
    used.add(key(f.name));
    // Touched means ticked, or weights changed from what was suggested.
    const was = o.target ?? f.target;
    const touched = o.done || !!o.ss || o.sets.some((x, k) => x.kg !== (was ? (was.kgs[k] ?? was.kgs[was.kgs.length - 1] ?? 0) : 0));
    return touched ? { ...o, dose: f.dose, planned: true, circuit: f.circuit, target: o.target ?? f.target } : f;
  });
  // Anything else already logged or added by hand stays, as an extra.
  const rest = s.exercises.filter((e) => !used.has(key(e.name)) && (!e.planned || e.done)).map((e) => ({ ...e, planned: false }));
  const same = exercises.length + rest.length === s.exercises.length && [...exercises, ...rest].every((e, i) => e === s.exercises[i] || JSON.stringify(e) === JSON.stringify(s.exercises[i])) && fresh.title === s.title;
  return same ? s : { ...s, title: fresh.title, rounds: s.rounds ?? 0, exercises: [...exercises, ...rest] };
}

const patch = (s: Session, i: number, f: (e: ExLog) => ExLog): Session => ({ ...s, exercises: s.exercises.map((e, k) => (k === i ? f(e) : e)) });

export const toggleDone = (s: Session, i: number) => patch(s, i, (e) => ({ ...e, done: !e.done }));
export const markAllDone = (s: Session): Session => ({ ...s, exercises: s.exercises.map((e) => ({ ...e, done: true })) });
export const setSet = (s: Session, i: number, k: number, v: { reps?: number; kg?: number; type?: SetType | null; rpe?: number | null }) =>
  patch(s, i, (e) => ({
    ...e,
    done: true,
    sets: e.sets.map((x, j) => {
      if (j !== k) return x;
      const { type: _t, rpe: _r, ...rest } = x;
      const type = v.type === undefined ? x.type : v.type ?? undefined;
      const rpe = v.rpe === undefined ? x.rpe : v.rpe ?? undefined;
      return { ...rest, reps: Math.max(0, Math.min(500, v.reps ?? x.reps)), kg: Math.max(0, Math.min(1000, v.kg ?? x.kg)), ...(type ? { type } : {}), ...(rpe ? { rpe } : {}) };
    }),
  }));
const untick = (x: SetLog): SetLog => {
  const { ok: _o, at: _a, ...r } = x;
  return r;
};
/** Tick or untick one set. Ticking stamps the time, so drop sets can be spotted. */
export function toggleSetOk(s: Session, i: number, k: number, now: number = Date.now()): Session {
  return patch(s, i, (e) => {
    const sets = e.sets.map((x, j) => (j === k ? (x.ok ? untick(x) : { ...x, ok: true, at: now }) : x));
    return { ...e, done: sets.some((x) => x.ok), sets };
  });
}
/**
 * Change one set. Sets after it that are not ticked yet follow it when they still had the old weight (or the old reps),
 * so the first set you fix carries the rest and a pyramid you built by hand stays as it is. Editing does not tick anything.
 */
export function editSet(s: Session, i: number, k: number, v: { reps?: number; kg?: number }): Session {
  const clampKg = (n: number) => Math.max(0, Math.min(1000, Math.round(n * 100) / 100));
  const clampReps = (n: number) => Math.max(0, Math.min(500, Math.round(n)));
  return patch(s, i, (e) => {
    const old = e.sets[k];
    if (!old) return e;
    return {
      ...e,
      sets: e.sets.map((x, j) => {
        if (j === k) return { ...x, ...(v.kg != null ? { kg: clampKg(v.kg) } : {}), ...(v.reps != null ? { reps: clampReps(v.reps) } : {}) };
        if (j < k || x.ok) return x;
        return { ...x, ...(v.kg != null && x.kg === old.kg ? { kg: clampKg(v.kg) } : {}), ...(v.reps != null && x.reps === old.reps ? { reps: clampReps(v.reps) } : {}) };
      }),
    };
  });
}
/** Mark a set as a warm-up, a drop set or a normal set by hand. Passing null goes back to what the app works out. */
export const setKind = (s: Session, i: number, k: number, type: SetType | null): Session =>
  patch(s, i, (e) => ({ ...e, sets: e.sets.map((x, j) => (j === k ? (({ type: _t, ...r }) => (type ? { ...r, type } : r))(x) : x)) }));
/** How many more reps you could have done on the last set. Saved as an RPE on that set, so suggestions can use it. Null clears it. */
export function setEffort(s: Session, i: number, effort: Effort | null): Session {
  return patch(s, i, (e) => {
    const last = e.sets.map((x, j) => ({ x, j })).filter((y) => y.x.ok).pop()?.j ?? e.sets.length - 1;
    const rpe = effort == null ? undefined : EFFORTS.find((f) => f.v === effort)?.rpe;
    const { effort: _f, ...rest } = e;
    return { ...rest, ...(effort == null ? {} : { effort }), sets: e.sets.map((x, j) => (j === last ? (({ rpe: _r, ...r }) => (rpe ? { ...r, rpe } : r))(x) : (({ rpe: _r, ...r }) => r)(x))) };
  });
}
export const startWorkout = (s: Session, at: number): Session => (s.startedAt ? s : { ...s, startedAt: at });
export const setNote = (s: Session, i: number, text: string) => patch(s, i, (e) => ({ ...e, note: text.trim() ? text.trim().slice(0, 300) : undefined }));
/** The newest note you left on this exercise in an earlier session. */
export function lastNote(w: Workouts, name: string, before: string): string | null {
  for (const x of Object.values(w.sessions).sort((a, b) => (a.date < b.date ? 1 : -1))) {
    if (x.date >= before) continue;
    const e = x.exercises.find((y) => y.name === name && y.note);
    if (e) return e.note as string;
  }
  return null;
}
/** Seconds of rest after each set: what you chose for this exercise, else a sensible default. */
/** Heavy sets need longer rests and high-rep sets shorter ones. Your own choice for an exercise always wins. */
export function restByDose(name: string, dose?: string): number {
  const base = defaultRest(name);
  if (!dose || isTimed(name, dose)) return base;
  const top = repRange(dose).max;
  if (top <= 6) return 180;
  if (top <= 8) return Math.max(base, 120);
  if (top >= 15) return Math.min(base, 60);
  return base;
}
export const restFor = (w: Workouts, name: string, dose?: string) => w.rest?.[name] ?? (w.restDefault != null && !(dose && isTimed(name, dose)) ? w.restDefault : restByDose(name, dose));
/** Swap one exercise for another. Sets restart from the suggestion for the new exercise. */
export function swapExercise(s: Session, i: number, newName: string, w: Workouts): Session {
  const e = s.exercises[i];
  if (!e || s.exercises.some((x) => x.name.toLowerCase() === newName.toLowerCase())) return s;
  const target = suggestFor(w, newName, e.dose, s.date);
  return patch(s, i, (o) => {
    const { note: _n, target: _t, ...rest } = o;
    return { ...rest, name: newName, done: false, sets: setsFor(o.dose, target), ...(target ? { target } : {}), swappedFrom: o.swappedFrom ?? o.name };
  });
}
export const addSet = (s: Session, i: number) =>
  patch(s, i, (e) => ({ ...e, sets: [...e.sets, e.sets[e.sets.length - 1] ?? { reps: 10, kg: 0 }] }));
/** Adds a drop set: the last weight cut by a quarter, same reps, marked by hand so it never counts for records. */
export const addDropSet = (s: Session, i: number) =>
  patch(s, i, (e) => {
    const base = [...e.sets].reverse().find((x) => x.type !== 'warmup') ?? e.sets[e.sets.length - 1] ?? { reps: 10, kg: 0 };
    const kg = base.kg > 0 ? snapKg(base.kg * 0.75) : 0;
    return { ...e, sets: [...e.sets, { reps: base.reps, kg, type: 'drop' as const }] };
  });
export const removeSet = (s: Session, i: number) => patch(s, i, (e) => ({ ...e, sets: e.sets.length > 1 ? e.sets.slice(0, -1) : e.sets }));

/** An exercise the person did on top of the plan. Starts with the last weight they used for it. */
export function addExtra(s: Session, name: string, prs: Record<string, PR>): Session {
  const n = name.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!n || s.exercises.some((e) => e.name.toLowerCase() === n.toLowerCase())) return s;
  const pr = prs[n];
  return { ...s, exercises: [...s.exercises, { name: n, dose: 'extra', planned: false, done: true, sets: [{ reps: pr?.reps ?? 10, kg: pr?.kg ?? 0 }] }] };
}
export const removeExtra = (s: Session, i: number): Session => ({ ...s, exercises: s.exercises.filter((e, k) => k !== i || e.planned) });

/** Heavier is better; at the same weight, more reps. With no weight (body weight) it is just reps. */
export const beats = (a: SetLog, b: PR | undefined) => !b || a.kg > b.kg || (a.kg === b.kg && a.reps > b.reps);

export function best(sets: SetLog[]): SetLog | null {
  let top: SetLog | null = null;
  for (const x of working(sets)) if (x.reps > 0 && (!top || x.kg > top.kg || (x.kg === top.kg && x.reps > top.reps))) top = x;
  return top;
}

export const prText = (p: { kg: number; reps: number }) => (p.kg > 0 ? `${p.kg} kg × ${p.reps}` : `${p.reps} reps`);

/** Saves the session and updates records. The finish time is set once, the first time; editing and finishing again keeps it. Only exercises ticked as done count. A first ever log sets a record but is not called a "new PR". */
export function finish(w: Workouts, s: Session, now: number): Workouts {
  const prs = { ...w.prs };
  const fresh: string[] = [];
  for (const e of s.exercises) {
    if (!e.done) continue;
    const top = best(doneSets(e));
    if (!top) continue;
    const old = prs[e.name];
    if (beats(top, old)) {
      prs[e.name] = { kg: top.kg, reps: top.reps, date: s.date };
      if (old) fresh.push(`${e.name}: ${prText(top)}`);
    }
  }
  const sessions = { ...w.sessions, [s.date]: { ...s, finishedAt: s.finishedAt ?? now, newPRs: fresh } };
  // Every session is kept, and so are the records.
  return { ...w, sessions, prs };
}

/** A set as shown next to "Last": "40 × 8" with a weight, just "12" for a reps-only set. */
export const lastLabel = (x: { kg: number; reps: number }) => (x.kg > 0 ? `${x.kg} × ${x.reps}` : `${x.reps}`);

/** The weight to offer as "Last", only when the set had one. A reps-only "12" is reps, not kilograms: NaN. */
export function lastKgOf(text: string | null): number {
  const m = text?.match(/^(\d+(?:\.\d+)?)\s*×/);
  return m ? parseFloat(m[1]) : NaN;
}

export const doneCount = (s: Session) => s.exercises.filter((e) => e.done).length;

/** "3 × 40 kg × 8" for equal sets, "40 kg × 8, 42.5 kg × 6" when they differ. */
export function setsText(sets: SetLog[]): string {
  if (!sets.length) return '';
  const one = (x: SetLog) => (x.kg > 0 ? `${x.kg} kg × ${x.reps}` : `${x.reps} reps`);
  const same = sets.every((x) => x.kg === sets[0].kg && x.reps === sets[0].reps);
  return same ? `${sets.length} × ${one(sets[0])}` : sets.map(one).join(', ');
}

/** Every finished or ticked log of one exercise, newest first. */
export function historyOf(w: Workouts, name: string, limit = 20): { date: string; sets: SetLog[] }[] {
  const out: { date: string; sets: SetLog[] }[] = [];
  for (const s of Object.values(w.sessions)) {
    const e = s.exercises.find((x) => x.name === name && x.done);
    const sets = e ? working(doneSets(e)).filter((x) => x.reps > 0) : [];
    if (e && sets.length) out.push({ date: s.date, sets });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, limit);
}

/** Set a record by hand (for a lift done before you started using the app). */
export function setRecord(w: Workouts, name: string, kg: number, reps: number, date: string): Workouts {
  if (!(reps > 0) || kg < 0) return w;
  return { ...w, prs: { ...w.prs, [name]: { kg, reps, date } } };
}

export function clearRecord(w: Workouts, name: string): Workouts {
  const { [name]: _gone, ...rest } = w.prs;
  return { ...w, prs: rest };
}

export const circuitItems = (s: Session) => s.exercises.map((e, i) => ({ e, i })).filter((x) => x.e.circuit);
export const circuitRounds = (s: Session) => Math.max(0, ...circuitItems(s).map((x) => x.e.sets.length));

/** One more round of the circuit. When the last round is done every move in it counts as done. */
export function finishRound(s: Session): Session {
  const total = circuitRounds(s);
  const rounds = Math.min(total, (s.rounds ?? 0) + 1);
  return { ...s, rounds, exercises: s.exercises.map((e) => (e.circuit ? { ...e, done: rounds >= total } : e)) };
}
export const undoRound = (s: Session): Session => ({ ...s, rounds: Math.max(0, (s.rounds ?? 0) - 1), exercises: s.exercises.map((e) => (e.circuit ? { ...e, done: false } : e)) });

export const setBody = (s: Session, which: 'before' | 'after', kg: number): Session => {
  const v = Math.min(250, Math.max(30, Math.round(kg * 10) / 10));
  return which === 'before' ? { ...s, bodyBefore: v } : { ...s, bodyAfter: v };
};

/** Weight lost over the session, and how much to drink to replace it (about one and a half times as much). */
export function sweatLoss(s: Session): { lossKg: number; drinkMl: number } | null {
  if (s.bodyBefore == null || s.bodyAfter == null) return null;
  const lossKg = Math.round((s.bodyBefore - s.bodyAfter) * 10) / 10;
  return { lossKg, drinkMl: lossKg > 0 ? Math.round((lossKg * 1500) / 50) * 50 : 0 };
}

/** The exercise to do now: the first one, not in the core circuit, that still has a set to tick. -1 when everything is done. */
export const currentIndex = (s: Session): number => s.exercises.findIndex((e) => !e.circuit && !complete(e));

/** Rest after ticking set k of exercise i, and what comes next. The last set of an exercise rests before the next exercise. Null at the very end. */
export function restAfter(s: Session, i: number, k: number, w: Workouts): { sec: number; next: string } | null {
  const e = s.exercises[i];
  if (!e) return null;
  const g = groupOf(s, i);
  if (g.length > 1) {
    // In a superset rest comes after the last move of the round.
    if (i !== g[g.length - 1]) return null;
    const rounds = supersetRounds(s, g);
    const first = s.exercises[g[0]];
    if (k < rounds - 1) return { sec: restFor(w, e.name, e.dose), next: `${first.name} round ${k + 2}` };
  } else if (k < e.sets.length - 1) return { sec: restFor(w, e.name, e.dose), next: `${e.name} set ${k + 2}` };
  // The last set (or round): rest before whatever comes next.
  const after = s.exercises.findIndex((x, j) => j > Math.max(...g) && !x.circuit && !complete(x));
  if (after < 0) return null;
  const nx = s.exercises[after];
  return { sec: restFor(w, nx.name, nx.dose), next: `${nx.name} set 1` };
}

/** Exercises linked into one superset with exercise i, in order. Just [i] when it is on its own. */
export function groupOf(s: Session, i: number): number[] {
  const e = s.exercises[i];
  if (!e || !e.ss) return [i];
  const out: number[] = [];
  s.exercises.forEach((x, j) => { if (x.ss === e.ss && !x.circuit) out.push(j); });
  return out.length > 1 ? out : [i];
}
export const supersetRounds = (s: Session, idx: number[]) => Math.min(...idx.map((j) => s.exercises[j].sets.length));
/** Link exercise i with the next one into a superset. Both must be plain exercises. */
export function linkSuperset(s: Session, i: number): Session {
  const a = s.exercises[i];
  const b = s.exercises[i + 1];
  if (!a || !b || a.circuit || b.circuit) return s;
  const id = a.ss ?? b.ss ?? `ss-${i}-${a.name}`;
  return { ...s, exercises: s.exercises.map((e, j) => (j === i || j === i + 1 ? { ...e, ss: id } : e)) };
}
export function unlinkSuperset(s: Session, i: number): Session {
  const id = s.exercises[i]?.ss;
  if (!id) return s;
  return { ...s, exercises: s.exercises.map((e) => { if (e.ss !== id) return e; const { ss: _g, ...r } = e; return r; }) };
}
/** Tick, or untick, round r of a superset for every move in it. */
export function toggleRound(s: Session, idx: number[], r: number, now: number = Date.now()): Session {
  const all = idx.every((j) => s.exercises[j]?.sets[r]?.ok);
  let out = s;
  for (const j of idx) {
    const on = !!out.exercises[j]?.sets[r]?.ok;
    if (all ? on : !on) out = toggleSetOk(out, j, r, now);
  }
  return out;
}
export const roundDone = (s: Session, idx: number[], r: number) => idx.every((j) => s.exercises[j]?.sets[r]?.ok);
/** The note for the whole workout. */
export const setWorkoutNote = (s: Session, text: string): Session => {
  const { note: _n, ...rest } = s;
  return text.trim() ? { ...rest, note: text.trim().slice(0, 300) } : rest;
};

/** Warm-up ramp before the first working set: [percent of the working weight, reps]. Heavier lifts get more steps. Under 30 kg there is nothing to ramp. */
export function warmupPlan(topKg: number): { kg: number; reps: number }[] {
  if (!(topKg >= 30)) return [];
  const steps: [number, number][] = topKg >= 100 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : topKg >= 60 ? [[0.5, 8], [0.75, 4]] : [[0.6, 6]];
  const out: { kg: number; reps: number }[] = [];
  for (const [pct, reps] of steps) {
    const kg = Math.round((topKg * pct) / 2.5) * 2.5;
    if (kg > 0 && kg < topKg && !out.some((x) => x.kg === kg)) out.push({ kg, reps });
  }
  return out;
}
/** The working weight of an exercise: its heaviest set that is not already a warm-up. */
/** Index of the top set: the heaviest work set that was ticked (or the heaviest of all, when nothing is ticked). -1 when there is none. */
export function topSetIndex(e: ExLog): number {
  const kinds = kindsOf(e.sets);
  const ok = e.sets.some((x, k) => x.ok && kinds[k] !== 'warmup');
  let best = -1;
  e.sets.forEach((x, k) => {
    if (kinds[k] === 'warmup' || (ok && !x.ok) || !(x.kg > 0)) return;
    if (best < 0 || x.kg > e.sets[best].kg || (x.kg === e.sets[best].kg && x.reps > e.sets[best].reps)) best = k;
  });
  return best;
}
/** How hard one set felt, 5 to 10. Null clears it. */
export function setSetRpe(s: Session, i: number, k: number, rpe: number | null): Session {
  return patch(s, i, (e) => ({ ...e, sets: e.sets.map((x, j) => (j === k ? (({ rpe: _r, ...r }) => (rpe != null && rpe >= 5 && rpe <= 10 ? { ...r, rpe } : r))(x) : x)) }));
}
export const workingTop = (e: ExLog): number => Math.max(0, ...e.sets.filter((x) => x.type !== 'warmup').map((x) => x.kg));
export const hasWarmups = (e: ExLog) => e.sets.some((x) => x.type === 'warmup');
/** Puts the warm-up sets in front of the first set. They never count for records or suggestions. Does nothing if there are warm-ups already or no weight yet. */
export const addWarmups = (s: Session, i: number): Session =>
  patch(s, i, (e) => {
    if (hasWarmups(e)) return e;
    const ramp = warmupPlan(workingTop(e));
    if (!ramp.length) return e;
    return { ...e, sets: [...ramp.map((r): SetLog => ({ reps: r.reps, kg: r.kg, type: 'warmup' })), ...e.sets] };
  });

/** The weight to copy into your body weight: the one before training, since the one after is lower from sweat. Falls back to the after weight when that is all there is. */
export const bodyWeightOf = (s: Session): number | null => s.bodyBefore ?? s.bodyAfter ?? null;
