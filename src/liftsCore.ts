// My lifts: each main lift's estimated max, from your logs or a number you typed. Pure.
import { liftIdOf, LIFT_LABEL } from './liftIdCore';
import { est1rm } from './prCore';
import type { LiftId, SportProfile } from './sportCore';

export const MAIN_LIFTS: LiftId[] = ['squat', 'bench', 'deadlift', 'press'];
export const TOTAL_LIFTS: LiftId[] = ['squat', 'bench', 'deadlift'];
const DAY = 86_400_000;
const WINDOW_DAYS = 90;

type Prs = Record<string, { kg: number; reps: number; date: string }>;
export type LiftRow = { id: LiftId; label: string; e1rm: number | null; src: 'log' | 'typed' | 'none'; date: string | null; tm: number | null };

const ms = (d: string) => new Date(`${d}T12:00:00`).getTime();

/** Best estimated max for a lift from records set in the last 90 days. Sets of 1 to 12 reps count. */
export function e1rmFromPrs(prs: Prs, id: LiftId, now: number): { kg: number; date: string } | null {
  let best: { kg: number; date: string } | null = null;
  for (const [name, p] of Object.entries(prs)) {
    if (liftIdOf(name) !== id || !(p.reps > 0)) continue;
    const at = ms(p.date);
    if (!Number.isFinite(at) || now - at > WINDOW_DAYS * DAY) continue;
    const e = est1rm(p.kg, p.reps);
    if (e != null && (!best || e > best.kg)) best = { kg: e, date: p.date };
  }
  return best;
}

/** The number to use for a lift: a typed max or a logged one, whichever is newer. A tie goes to the log. */
export function liftRows(profile: SportProfile | null, prs: Prs, now: number, lifts: LiftId[] = MAIN_LIFTS): LiftRow[] {
  const tmPct = profile?.pl?.tmPct ?? 0.9;
  return lifts.map((id) => {
    const log = e1rmFromPrs(prs, id, now);
    const m = profile?.pl?.maxes[id];
    const typed = m ? { kg: m.kg, date: m.date } : null;
    const pick = log && (!typed || log.date >= typed.date) ? { ...log, src: 'log' as const } : typed ? { ...typed, src: 'typed' as const } : null;
    return { id, label: LIFT_LABEL[id], e1rm: pick ? pick.kg : null, src: pick ? pick.src : 'none', date: pick ? pick.date : null, tm: pick ? Math.round((pick.kg * tmPct) / 2.5) * 2.5 : null };
  });
}

/** The total of the big three that have a number. Null when none do. `partial` is true when one is missing. */
export function totalOf(rows: LiftRow[]): { kg: number; partial: boolean } | null {
  const have = rows.filter((r) => TOTAL_LIFTS.includes(r.id) && r.e1rm != null);
  if (!have.length) return null;
  return { kg: have.reduce((a, r) => a + (r.e1rm as number), 0), partial: have.length < TOTAL_LIFTS.length };
}

export const kgText = (kg: number) => `${Math.round(kg * 2) / 2} kg`;
