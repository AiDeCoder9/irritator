/** Pure logic for logging workouts and personal records. No storage and no React. */
import { defaultRest } from './exercisePick';
import { splitCircuit } from './circuitCore';
import { isTimed } from './timerCore';
import type { DayPlan } from './planCore';

/** A normal set has no type. Warm-ups never count for records, suggestions or charts. */
export type SetType = 'warmup' | 'failure' | 'drop';
export const SET_TYPES: [SetType, string][] = [['warmup', 'Warm-up'], ['failure', 'Failure'], ['drop', 'Drop set']];
/** RPE is how hard it felt, 6 (easy) to 10 (nothing left). */
export const RPE_VALUES = [6, 7, 8, 9, 10];
export type SetLog = { reps: number; kg: number; type?: SetType; rpe?: number; /** Ticked as finished. */ ok?: boolean };
export const working = (sets: SetLog[]) => sets.filter((x) => x.type !== 'warmup');
export type ExLog = { name: string; dose: string; planned: boolean; done: boolean; sets: SetLog[]; /** Part of today's core circuit. */ circuit?: boolean; /** The weights suggested from your last sessions, and why. */ target?: { kgs: number[]; why: string }; /** The planned exercise this one replaced. */ swappedFrom?: string; note?: string };
export type Session = { date: string; title: string; exercises: ExLog[]; finishedAt: number | null; newPRs: string[]; /** When you pressed Start workout. */ startedAt?: number; /** Core circuit rounds finished so far. */ rounds?: number; /** Body weight in kg before and after training. */ bodyBefore?: number; bodyAfter?: number };
export type PR = { kg: number; reps: number; date: string };
/** A gym visit that has started. Today shows the workout while it lasts. */
export type Visit = { at: number; gymId: string | null; left: boolean };
export type Workouts = { sessions: Record<string, Session>; prs: Record<string, PR>; visit?: Visit | null; /** Rest in seconds after a set, chosen per exercise. */ rest?: Record<string, number> };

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

const stepFor = (kg: number) => Math.max(1.25, Math.round((kg * 0.05) / 1.25) * 1.25);
const tidy = (kg: number) => Math.round(kg * 100) / 100;

/**
 * Double progression: do every set at the top of the rep range, then add weight. Two bad sessions in a row
 * (most sets below the bottom of the range) lowers it a little. Each set keeps its own weight, so pyramids stay.
 * Uses only logged sessions before `before`, so today's draft never changes today's target.
 */
export function suggestFor(w: Workouts, name: string, dose: string, before?: string): { kgs: number[]; why: string } | null {
  if (isTimed(name, dose)) return null;
  const hist = historyOf(w, name, 40).filter((h) => !before || h.date < before).slice(0, 2);
  const last = hist[0]?.sets;
  if (!last || !last.some((x) => x.kg > 0)) return null;
  const { min, max } = repRange(dose);
  const poor = (sets: SetLog[]) => sets.filter((x) => x.reps < min).length * 2 >= sets.length;
  const rpes = last.filter((x) => x.rpe).map((x) => x.rpe as number);
  const maxed = rpes.length > 0 && rpes.reduce((a, b) => a + b, 0) / rpes.length >= 9.5;
  if (last.every((x) => x.reps >= max) && maxed) return { kgs: last.map((x) => x.kg), why: `You hit ${max} reps, but it felt like your limit. Stay at this weight once more.` };
  if (last.every((x) => x.reps >= max)) return { kgs: last.map((x) => tidy(x.kg + (x.kg > 0 ? stepFor(x.kg) : 0))), why: `You did ${max} reps on every set last time. Go a little heavier.` };
  if (poor(last) && hist[1] && poor(hist[1].sets)) return { kgs: last.map((x) => tidy(Math.max(0, x.kg - stepFor(x.kg)))), why: 'The reps came up short twice. Take a little off and build back up.' };
  return { kgs: last.map((x) => x.kg), why: `Same as last time. Get ${max} reps on every set, then go up.` };
}

const setsFor = (dose: string, target: { kgs: number[] } | null): SetLog[] => {
  const { sets, reps } = parseDose(dose);
  return Array.from({ length: sets }, (_, k) => ({ reps, kg: target ? (target.kgs[k] ?? target.kgs[target.kgs.length - 1] ?? 0) : 0 }));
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
    const touched = o.done || o.sets.some((x, k) => x.kg !== (was ? (was.kgs[k] ?? was.kgs[was.kgs.length - 1] ?? 0) : 0));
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
export const toggleSetOk = (s: Session, i: number, k: number) =>
  patch(s, i, (e) => ({ ...e, done: true, sets: e.sets.map((x, j) => (j === k ? (x.ok ? (({ ok: _o, ...r }) => r)(x) : { ...x, ok: true }) : x)) }));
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
export const restFor = (w: Workouts, name: string) => w.rest?.[name] ?? defaultRest(name);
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

/** Saves the session and updates records. Only exercises ticked as done count. A first ever log sets a record but is not called a "new PR". */
export function finish(w: Workouts, s: Session, now: number): Workouts {
  const prs = { ...w.prs };
  const fresh: string[] = [];
  for (const e of s.exercises) {
    if (!e.done) continue;
    const top = best(e.sets);
    if (!top) continue;
    const old = prs[e.name];
    if (beats(top, old)) {
      prs[e.name] = { kg: top.kg, reps: top.reps, date: s.date };
      if (old) fresh.push(`${e.name}: ${prText(top)}`);
    }
  }
  const sessions = { ...w.sessions, [s.date]: { ...s, finishedAt: now, newPRs: fresh } };
  // Keep about four months of sessions. Records are kept for good.
  const keys = Object.keys(sessions).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 120))) delete sessions[k];
  return { ...w, sessions, prs };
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
    const sets = e ? working(e.sets).filter((x) => x.reps > 0) : [];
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
