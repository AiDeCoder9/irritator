// Progress v2 phase 2 logic: units, preferences, editing weigh-ins, monthly check-in, lift history. Pure, so it can be tested alone.
import { est1rm } from './prCore';
import { ymd } from './progressCore';
import type { Water } from './waterCore';
import { historyOf, type Workouts } from './workoutCore';
import { addDays } from './dateCore';

const DAY = 86_400_000;
const r1 = (x: number) => Math.round(x * 10) / 10;

/* ---------- units: everything is stored in kg and cm, units only change what is shown ---------- */

export type Units = { weight: 'kg' | 'lb'; length: 'cm' | 'in' };
const KG_LB = 2.20462;
const CM_IN = 2.54;
export const wOut = (kg: number, u: Units) => (u.weight === 'lb' ? r1(kg * KG_LB) : r1(kg));
/** A weight for reading: "72.5 kg" as stored, or "159.8 lb". Kilograms are shown exactly as stored, not rounded. */
export const wText = (kg: number, u: Units) => (u.weight === 'lb' ? `${r1(kg * KG_LB)} lb` : `${kg} kg`);
export const wIn = (v: number, u: Units) => (u.weight === 'lb' ? v / KG_LB : v);
export const lOut = (cm: number, u: Units) => (u.length === 'in' ? r1(cm / CM_IN) : r1(cm));
export const lIn = (v: number, u: Units) => (u.length === 'in' ? v * CM_IN : v);
/** Step for the plus and minus buttons, in the shown unit. */
export const wStep = (u: Units) => (u.weight === 'lb' ? 0.2 : 0.1);
export const lStep = (u: Units) => (u.length === 'in' ? 0.25 : 0.5);

/* ---------- preferences ---------- */

export type Prefs = { units: Units; remind: { on: boolean; day: number; hour: number }; checkins: string[] };
export const prefsDefault: Prefs = { units: { weight: 'kg', length: 'cm' }, remind: { on: false, day: 1, hour: 8 }, checkins: [] };

export function parsePrefs(x: unknown): Prefs {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Prefs>;
  const u = o.units;
  const r = o.remind;
  return {
    units: { weight: u?.weight === 'lb' ? 'lb' : 'kg', length: u?.length === 'in' ? 'in' : 'cm' },
    remind: {
      on: r?.on === true,
      day: typeof r?.day === 'number' && r.day >= 0 && r.day <= 6 ? Math.round(r.day) : 1,
      hour: typeof r?.hour === 'number' && r.hour >= 5 && r.hour <= 22 ? Math.round(r.hour) : 8,
    },
    checkins: Array.isArray(o.checkins) ? o.checkins.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-24) : [],
  };
}

/** The next `count` times a weekly reminder should fire (day 0 is Sunday). Always in the future. */
export function nextWeekly(now: number, day: number, hour: number, count: number): number[] {
  const d = new Date(now);
  d.setHours(hour, 0, 0, 0);
  d.setDate(d.getDate() + ((day - d.getDay() + 7) % 7));
  if (d.getTime() <= now + 60_000) d.setDate(d.getDate() + 7);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    out.push(d.getTime());
    d.setDate(d.getDate() + 7);
  }
  return out;
}

/* ---------- monthly check-in ---------- */

const dayNum = (s: string) => Math.round(new Date(`${s}T12:00:00`).getTime() / DAY);

/**
 * Whether a monthly check-in is due: 4 weeks since the last one, or since the first entry when there has been none.
 * `firstDate` is the earliest weigh-in or measurement. Nothing is due before there is something to compare.
 */
export function monthlyState(p: Prefs, firstDate: string | null, today: string): { due: boolean; last: string | null; daysSince: number | null } {
  const last = p.checkins.length ? p.checkins[p.checkins.length - 1] : null;
  const base = last ?? firstDate;
  if (!base) return { due: false, last, daysSince: null };
  const daysSince = dayNum(today) - dayNum(base);
  return { due: daysSince >= 28, last, daysSince };
}

export const addCheckin = (p: Prefs, date: string): Prefs => (p.checkins.includes(date) ? p : { ...p, checkins: [...p.checkins, date].sort().slice(-24) });

/* ---------- editing weigh-ins ---------- */

/** Puts a weigh-in on the day of `t`, replacing any other that day. The current weight follows the newest weigh-in. */
export function putWeight(w: Water, kg: number, t: number): Water {
  const v = Math.min(250, Math.max(30, Math.round(kg * 10) / 10));
  const day = ymd(t);
  const log = [...w.weightLog.filter((e) => ymd(e.t) !== day), { t, kg: v }].sort((a, b) => a.t - b.t);
  return { ...w, weightLog: log, weightKg: log[log.length - 1].kg };
}

/** Removes the weigh-in made at exactly `t`. The current weight follows the newest one left, and stays as it was when none is left. */
export function removeWeight(w: Water, t: number): Water {
  const log = w.weightLog.filter((e) => e.t !== t);
  return { ...w, weightLog: log, weightKg: log.length ? [...log].sort((a, b) => a.t - b.t)[log.length - 1].kg : w.weightKg };
}

/** Noon on a yyyy-mm-dd date, so a back-dated weigh-in lands on that day in any time zone. */
export const noonOf = (date: string) => new Date(`${date}T12:00:00`).getTime();

/** The date a number of days before `today`. */
export const daysBefore = (today: string, n: number) => ymd(addDays(noonOf(today), -n));

/* ---------- lifts ---------- */

export type LiftPoint = { date: string; kg: number; reps: number; est: number | null; score: number };

/** The best set of each session for one lift, oldest first. Score is the one-rep-max estimate, or the weight, or the reps for bodyweight. */
export function liftSeries(w: Workouts, name: string): LiftPoint[] {
  return historyOf(w, name, 400)
    .map((h) => {
      let best = h.sets[0];
      let bestScore = -1;
      for (const s of h.sets) {
        const e = est1rm(s.kg, s.reps);
        const sc = e ?? (s.kg > 0 ? s.kg : s.reps);
        if (sc > bestScore) {
          bestScore = sc;
          best = s;
        }
      }
      return { date: h.date, kg: best.kg, reps: best.reps, est: est1rm(best.kg, best.reps), score: bestScore };
    })
    .reverse();
}

/** Lifts logged at least once, the most recently trained first. */
export function liftNames(w: Workouts): string[] {
  const last = new Map<string, string>();
  for (const s of Object.values(w.sessions)) {
    for (const e of s.exercises) {
      if (!e.done) continue;
      const prev = last.get(e.name);
      if (!prev || s.date > prev) last.set(e.name, s.date);
    }
  }
  return [...last.entries()].sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : a[0].localeCompare(b[0]))).map(([n]) => n);
}

export type LiftUp = { name: string; from: number; to: number; kind: 'est' | 'kg' | 'reps' };

/** Lifts whose best score in the last `days` days beat everything before. Needs history from before the window. */
export function liftsUp(w: Workouts, now: number, days = 28): LiftUp[] {
  const cut = ymd(addDays(now, -days));
  const out: LiftUp[] = [];
  for (const name of liftNames(w)) {
    const ser = liftSeries(w, name);
    const before = ser.filter((p) => p.date < cut);
    const inside = ser.filter((p) => p.date >= cut);
    if (!before.length || !inside.length) continue;
    const from = Math.max(...before.map((p) => p.score));
    const to = Math.max(...inside.map((p) => p.score));
    if (to > from) out.push({ name, from, to, kind: ser.some((p) => p.est != null) ? 'est' : ser.some((p) => p.kg > 0) ? 'kg' : 'reps' });
  }
  return out.sort((a, b) => b.to - b.from - (a.to - a.from));
}

/** The value of a lift on or before a date, from its sessions. Null before the first. */
export function liftOn(series: LiftPoint[], date: string): number | null {
  let out: number | null = null;
  for (const p of series) if (p.date <= date) out = p.score;
  return out;
}

/** Days with a meal logged in the last `n` days, today included. */
export function foodDays(meals: { t: number }[], now: number, n = 7): number {
  const set = new Set<string>();
  const lo = ymd(addDays(now, -(n - 1)));
  for (const m of meals) {
    const d = ymd(m.t);
    if (d >= lo && d <= ymd(now)) set.add(d);
  }
  return set.size;
}

/** Sessions finished in each of the last `n` weeks (newest last), for a small bar chart. Weeks end today. */
export function weeklyCounts(times: number[], now: number, n = 8): number[] {
  const out = new Array(n).fill(0);
  for (const t of times) {
    const k = Math.floor((now - t) / (7 * DAY));
    if (k >= 0 && k < n) out[n - 1 - k]++;
  }
  return out;
}
