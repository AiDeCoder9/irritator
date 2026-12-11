// What the plan learns from your logs and the calendar: training blocks, volume balance, stalls, rotation.
// Pure. The plan builder asks for a context once and uses it; with no history the plan is the same as before.
import { sessionScore, stallOf } from './stall';
import { doneSets, working, type Workouts } from './workoutCore';

export type PlanCtx = {
  now: number;
  /** Done working sets per week for each muscle group over the last two weeks. Null until there is a week of history. */
  weekly: Record<string, number> | null;
  /** Exercise name to sessions in a row without progress. */
  stall: Record<string, number>;
  /** Exercises you swapped away from twice or more. */
  dropped: string[];
  /** The part of `dropped` that you skipped three times, not swapped. */
  skipped?: string[];
  /** Exercises you are progressing on. They stay put when accessories rotate. */
  keep: string[];
  /** Muscle groups whose volume change you undid this week. */
  ignoreVol?: string[];
};

let provider: (() => PlanCtx | undefined) | null = null;
export const setPlanContextProvider = (fn: () => PlanCtx | undefined) => { provider = fn; };
export function currentCtx(): PlanCtx | undefined {
  try { return provider?.(); } catch { return undefined; }
}

const DAY = 86_400_000;
const atNoon = (date: string) => Date.parse(`${date}T12:00:00`);

/** A week number that turns over on Monday, local time. */
export function weekOf(now: number): number {
  const d = new Date(now);
  const days = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  return Math.floor((days + 3) / 7);
}

export type Block = { week: 1 | 2 | 3 | 4; /** Week 4 of a block: an easy week is due. */ due: boolean; /** You said yes to it, so the sets are cut. */ deload: boolean; round: number };
/** Three weeks of building, then one easy week that waits for your yes. Missing start means this is the first week. */
export function blockOf(now: number, t: { blockStartWeek?: number | null; easyWeek?: number | null; deloadWeek?: number | null }): Block {
  const wk = weekOf(now);
  const n = Math.max(0, wk - (t.blockStartWeek ?? wk));
  const week = ((n % 4) + 1) as 1 | 2 | 3 | 4;
  return { week, due: week === 4, deload: (week === 4 && t.easyWeek === wk) || t.deloadWeek === wk, round: Math.floor(n / 4) };
}

const SETS = /^(\d+)(\s*×)/;
export const setsIn = (dose: string) => Number(dose.match(SETS)?.[1] ?? 0);
export function withSets(dose: string, n: number): string {
  return SETS.test(dose) ? dose.replace(SETS, `${n}$2`) : dose;
}
export const bumpSets = (dose: string, d: number) => (setsIn(dose) ? withSets(dose, Math.max(2, Math.min(5, setsIn(dose) + d))) : dose);
/** An easy week keeps the exercises and takes about 40 percent of the sets off. */
export const deloadDose = (dose: string) => (setsIn(dose) ? withSets(dose, Math.max(2, Math.round(setsIn(dose) * 0.6))) : dose);

/** Heavier and lower reps, or lighter and higher reps, for an exercise that will not move. */
export function shiftReps(dose: string): string {
  if (dose.includes('second') || !SETS.test(dose)) return dose;
  const m = dose.match(/×\s*(\d+)(?:\s*[–-]\s*(\d+))?/);
  if (!m) return dose;
  const top = Number(m[2] ?? m[1]);
  return dose.replace(/×\s*\d+(?:\s*[–-]\s*\d+)?/, top <= 10 ? '× 12–15' : '× 5–8');
}

/** Weekly set targets per muscle group. Small muscles need less. */
const SMALL = ['calves', 'forearms', 'traps', 'rearDelts', 'abs', 'obliques', 'lowerBack'];
export function setRange(group: string): { lo: number; hi: number } {
  if (SMALL.includes(group)) return { lo: 6, hi: 14 };
  if (group === 'biceps' || group === 'triceps') return { lo: 8, hi: 16 };
  return { lo: 10, hi: 20 };
}

/** Everything the plan needs from your logs. `groupOf` maps an exercise name to its muscle group. */
export function ctxFrom(w: Workouts, now: number, groupOf: (name: string) => string | undefined): PlanCtx {
  const sessions = Object.values(w.sessions).filter((s) => s.exercises.some((e) => e.done)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const scores: Record<string, { date: string; score: number }[]> = {};
  const swapped: Record<string, number> = {};
  const skips: Record<string, number> = {};
  const recent: Record<string, number> = {};
  let earliest = Infinity;
  for (const s of sessions) {
    const t = atNoon(s.date);
    earliest = Math.min(earliest, t);
    for (const e of s.exercises) {
      if (e.swappedFrom) swapped[e.swappedFrom] = (swapped[e.swappedFrom] ?? 0) + 1;
      if (!e.done) {
        if (s.finishedAt != null && e.planned && !e.swappedFrom && !e.circuit) skips[e.name] = (skips[e.name] ?? 0) + 1;
        continue;
      }
      const sets = working(doneSets(e)).filter((x) => x.reps > 0);
      if (!sets.length) continue;
      (scores[e.name] ??= []).push({ date: s.date, score: sessionScore(sets) });
      const g = groupOf(e.name);
      if (g && now - t <= 14 * DAY && t <= now) recent[g] = (recent[g] ?? 0) + sets.length;
    }
  }
  const stall: Record<string, number> = {};
  const keep: string[] = [];
  for (const [name, list] of Object.entries(scores)) {
    // An exercise you have not touched for six weeks starts fresh.
    if (now - atNoon(list[list.length - 1].date) > 42 * DAY) continue;
    const n = stallOf(list.map((x) => x.score));
    if (n > 0) stall[name] = n;
    else if (list.length >= 3) keep.push(name);
  }
  const span = Number.isFinite(earliest) ? now - earliest : 0;
  const weeks = Math.min(2, Math.max(1, span / (7 * DAY)));
  const weekly = span >= 7 * DAY ? Object.fromEntries(Object.entries(recent).map(([g, n]) => [g, Math.round((n / weeks) * 10) / 10])) : null;
  const lazy = Object.entries(skips).filter(([k, n]) => n >= 3 && !scores[k]?.some((x) => now - atNoon(x.date) < 21 * DAY)).map(([k]) => k);
  const dropped = [...new Set([...Object.entries(swapped).filter(([, n]) => n >= 2).map(([k]) => k), ...lazy])];
  return { now, weekly, stall, dropped, skipped: lazy, keep };
}

/** Start an easy week now, at any point in the block. The next block of four starts the week after. */
export function startEasyNow<T extends { blockStartWeek?: number | null; deloadWeek?: number | null; deloadFrom?: number | null; declinedWeek?: number | null }>(t: T, now: number): T {
  const wk = weekOf(now);
  return { ...t, deloadWeek: wk, deloadFrom: t.blockStartWeek ?? null, blockStartWeek: wk + 1, declinedWeek: null };
}
/** Go back to full sets and put the block back where it was. */
export function endEasyNow<T extends { blockStartWeek?: number | null; deloadWeek?: number | null; deloadFrom?: number | null }>(t: T): T {
  return { ...t, deloadWeek: null, blockStartWeek: t.deloadFrom ?? t.blockStartWeek ?? null, deloadFrom: null };
}
