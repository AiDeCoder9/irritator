/**
 * Challenges. Pure logic, no storage and no React.
 * A challenge never changes the training plan. It only reads what you already did (check-ins, finished workouts, records).
 * Progress is always worked out from that history, never stored.
 */
import { ymd, type DayEntry } from './progressCore';
import type { Workouts } from './workoutCore';

export type ChallengeId = 'no-excuses' | 'record-breaker' | 'back-again';
export type Def = { id: ChallengeId; kind: 'WEEK'; name: string; line: string; unit: string; glyph: 'check' | 'bolt' | 'arrow'; adds: string | null };

export const DEFS: Record<ChallengeId, Def> = {
  'no-excuses': { id: 'no-excuses', kind: 'WEEK', name: 'No Excuses', line: 'Do every session your plan has this week.', unit: 'sessions', glyph: 'check', adds: null },
  'record-breaker': { id: 'record-breaker', kind: 'WEEK', name: 'Record Breaker', line: 'Set 2 new lift records this week, in your normal sessions.', unit: 'records', glyph: 'bolt', adds: null },
  'back-again': { id: 'back-again', kind: 'WEEK', name: 'Back Again', line: 'A gentle restart: 2 sessions this week.', unit: 'sessions', glyph: 'arrow', adds: null },
};
export const ALL: ChallengeId[] = ['no-excuses', 'record-breaker', 'back-again'];

export type Active = { id: ChallengeId; startDate: string; endDate: string; target: number };
export type Done = { id: ChallengeId; kind: 'WEEK'; startDate: string; endDate: string; doneAt: number };
export type Challenges = { active: Active | null; done: Done[]; /** Week starts (like 2026-12-07) the person said no to. */ declined: string[]; /** Everything paused, for illness or injury. */ paused: boolean };
export const emptyChallenges: Challenges = { active: null, done: [], declined: [], paused: false };

const at = (date: string): Date => { const [y, m, d] = date.split('-').map(Number); return new Date(y, m - 1, d, 12); };

/** Monday to Sunday around `now`. */
export function weekOf(now: number): { start: string; end: string } {
  const d = new Date(now);
  const back = (d.getDay() + 6) % 7;
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, 12);
  const e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6, 12);
  return { start: ymd(s.getTime()), end: ymd(e.getTime()) };
}

export type Input = { history: DayEntry[]; workouts: Workouts; /** Gym sessions per week in the training plan. */ planSessions: number };

const inRange = (d: string, a: string, b: string) => d >= a && d <= b;

/** Days you trained in the range: a check-in that was done (not a run) or a finished workout log. One per day. */
export function sessionDays(inp: Input, a: string, b: string): string[] {
  const out = new Set<string>();
  inp.history.forEach((e) => { if (e.result === 'done' && e.kind !== 'run' && inRange(e.date, a, b)) out.add(e.date); });
  Object.values(inp.workouts.sessions).forEach((s) => { if (s.finishedAt != null && inRange(s.date, a, b)) out.add(s.date); });
  return [...out].sort();
}

export function recordsIn(inp: Input, a: string, b: string): number {
  return Object.values(inp.workouts.sessions).reduce((n, s) => (s.finishedAt != null && inRange(s.date, a, b) ? n + s.newPRs.length : n), 0);
}

export function progressOf(c: Active, inp: Input): number {
  if (c.id === 'record-breaker') return recordsIn(inp, c.startDate, c.endDate);
  return sessionDays(inp, c.startDate, c.endDate).length;
}

/** The sessions asked for: what the plan has, lowered to what you did lately when that is less, never under 1. */
export function sprintTarget(inp: Input, now: number): number {
  const w = weekOf(now);
  const from = ymd(at(w.start).getTime() - 28 * 86_400_000);
  const to = ymd(at(w.start).getTime() - 86_400_000);
  const recent = sessionDays(inp, from, to).length;
  const perWeek = Math.ceil(recent / 4);
  const plan = Math.max(1, Math.min(7, Math.round(inp.planSessions) || 1));
  return Math.max(1, recent === 0 ? Math.min(plan, 2) : Math.min(plan, Math.max(perWeek, 1)));
}

/** True when you did nothing in the 14 days before this week and you have used the app before. */
export function needsComeback(inp: Input, now: number): boolean {
  const w = weekOf(now);
  const to = ymd(at(w.start).getTime() - 86_400_000);
  const from = ymd(at(w.start).getTime() - 14 * 86_400_000);
  const ever = inp.history.length > 0 || Object.keys(inp.workouts.sessions).length > 0;
  return ever && sessionDays(inp, from, to).length === 0;
}

export type Offer = { id: ChallengeId; startDate: string; endDate: string; target: number };

export function offerFor(id: ChallengeId, inp: Input, now: number): Offer {
  const w = weekOf(now);
  const target = id === 'record-breaker' ? 2 : id === 'back-again' ? 2 : sprintTarget(inp, now);
  return { id, startDate: w.start, endDate: w.end, target };
}

/** The one the app suggests this week, or null when there is nothing to offer. */
export function suggest(c: Challenges, inp: Input, now: number): Offer | null {
  if (c.paused || c.active) return null;
  const w = weekOf(now);
  if (c.declined.includes(w.start)) return null;
  // Already finished one this week: do not offer another.
  if (c.done.some((d) => d.startDate === w.start)) return null;
  return offerFor(needsComeback(inp, now) ? 'back-again' : 'no-excuses', inp, now);
}

/** Options for the "pick another" list: all of them, with this week's numbers. */
export function menu(inp: Input, now: number): Offer[] {
  return ALL.map((id) => offerFor(id, inp, now));
}

export const accept = (c: Challenges, o: Offer): Challenges => ({ ...c, active: { id: o.id, startDate: o.startDate, endDate: o.endDate, target: o.target } });
export const decline = (c: Challenges, now: number): Challenges => {
  const w = weekOf(now).start;
  return c.declined.includes(w) ? c : { ...c, declined: [...c.declined, w].slice(-12) };
};
export const dropActive = (c: Challenges): Challenges => ({ ...c, active: null });
export const setPaused = (c: Challenges, paused: boolean): Challenges => ({ ...c, paused, active: paused ? null : c.active });

/**
 * Looks at the active challenge. Finished: moves to done and says which. Week over without finishing: drops quietly,
 * with no penalty, and the next one is offered as usual. A done challenge is kept forever.
 */
export function reconcile(c: Challenges, inp: Input, now: number): { next: Challenges; completed: Done | null } {
  const a = c.active;
  if (!a) return { next: c, completed: null };
  if (progressOf(a, inp) >= a.target) {
    const d: Done = { id: a.id, kind: 'WEEK', startDate: a.startDate, endDate: a.endDate, doneAt: now };
    return { next: { ...c, active: null, done: [...c.done.filter((x) => !(x.id === d.id && x.startDate === d.startDate)), d] }, completed: d };
  }
  if (ymd(now) > a.endDate) return { next: { ...c, active: null }, completed: null };
  return { next: c, completed: null };
}

export const earnedIds = (c: Challenges): ChallengeId[] => ALL.filter((id) => c.done.some((d) => d.id === id));
export const timesDone = (c: Challenges, id: ChallengeId): number => c.done.filter((d) => d.id === id).length;

/** "3 of 4 sessions", or "1 away" wording for the card. */
export function lineOf(a: Active, inp: Input): { done: number; text: string; pct: number; away: string } {
  const done = Math.min(a.target, progressOf(a, inp));
  const left = a.target - done;
  return { done, text: `${done} of ${a.target} ${DEFS[a.id].unit}`, pct: (done / a.target) * 100, away: left <= 0 ? 'Done' : left === 1 ? '1 away' : `${left} to go` };
}

export function daysLeft(a: Active, now: number): number {
  return Math.max(0, Math.round((at(a.endDate).getTime() - at(ymd(now)).getTime()) / 86_400_000));
}

export function load(raw: string | null): Challenges {
  try {
    const x = raw ? JSON.parse(raw) : null;
    if (!x || typeof x !== 'object') return emptyChallenges;
    const ok = (id: unknown): id is ChallengeId => typeof id === 'string' && id in DEFS;
    const a = x.active && ok(x.active.id) && typeof x.active.startDate === 'string' && typeof x.active.endDate === 'string' && Number(x.active.target) >= 1 ? { id: x.active.id, startDate: x.active.startDate, endDate: x.active.endDate, target: Number(x.active.target) } : null;
    const done: Done[] = Array.isArray(x.done) ? x.done.filter((d: Done) => d && ok(d.id) && typeof d.startDate === 'string').map((d: Done) => ({ id: d.id, kind: 'WEEK' as const, startDate: d.startDate, endDate: String(d.endDate ?? d.startDate), doneAt: Number(d.doneAt) || 0 })) : [];
    return { active: a, done, declined: Array.isArray(x.declined) ? x.declined.filter((s: unknown) => typeof s === 'string') : [], paused: x.paused === true };
  } catch {
    return emptyChallenges;
  }
}
