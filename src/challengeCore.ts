/**
 * Challenges. Pure logic, no storage and no React.
 * A challenge never changes the training plan. It only reads what you already did (check-ins, finished workouts, records).
 * Progress is always worked out from that history, never stored.
 * Four lengths: a day special, a week (Monday to Sunday), a 4 week block and the 12 week quest.
 */
import { ymd, type DayEntry } from './progressCore';
import { isStretch } from './stretchTag';
import { doneSets, type Workouts } from './workoutCore';

export type Kind = 'DAY' | 'WEEK' | 'BLOCK' | 'QUEST';
export type Glyph = 'check' | 'bolt' | 'arrow' | 'door' | 'plate' | 'peak' | 'cog' | 'one' | 'compass' | 'stretch' | 'sun' | 'spark';
export type ChallengeId =
  | 'clean-slate' | 'still-here' | 'long-way-down'
  | 'no-excuses' | 'flawless' | 'door-slam' | 'record-breaker' | 'stranger-danger' | 'deep-cut' | 'back-again'
  | 'iron-month' | 'hat-trick' | 'one-more' | 'clockwork'
  | 'long-game';
export type Def = { id: ChallengeId; kind: Kind; name: string; line: string; unit: string; glyph: Glyph; /** What it asks beyond the plan, or null when it is only the plan. */ adds: string | null };

export const DEFS: Record<ChallengeId, Def> = {
  'clean-slate': { id: 'clean-slate', kind: 'DAY', name: 'Clean Slate', line: 'It is the 1st. Train once today, or log a walk or run.', unit: 'session', glyph: 'sun', adds: null },
  'still-here': { id: 'still-here', kind: 'DAY', name: 'Still Here', line: 'A milestone day with the app. Show up once today to mark it.', unit: 'session', glyph: 'spark', adds: null },
  'long-way-down': { id: 'long-way-down', kind: 'DAY', name: 'Long Way Down', line: 'Do 3 stretch-tagged exercises in today’s session.', unit: 'exercises', glyph: 'stretch', adds: 'If your plan has fewer than 3 stretch exercises today, add them at the end of the workout.' },
  'no-excuses': { id: 'no-excuses', kind: 'WEEK', name: 'No Excuses', line: 'Do every session your plan has this week.', unit: 'sessions', glyph: 'check', adds: null },
  flawless: { id: 'flawless', kind: 'WEEK', name: 'Flawless', line: 'Tick every planned exercise in each session this week.', unit: 'sessions', glyph: 'spark', adds: null },
  'door-slam': { id: 'door-slam', kind: 'WEEK', name: 'Door Slam', line: 'Start strong: 2 sessions between Monday and Wednesday.', unit: 'sessions', glyph: 'door', adds: null },
  'record-breaker': { id: 'record-breaker', kind: 'WEEK', name: 'Record Breaker', line: 'Set 2 new lift records this week, in your normal sessions.', unit: 'records', glyph: 'bolt', adds: null },
  'stranger-danger': { id: 'stranger-danger', kind: 'WEEK', name: 'Stranger Danger', line: 'Log 2 exercises you have never logged before.', unit: 'new exercises', glyph: 'compass', adds: 'Add them at the end of a session, after your main lifts. Your plan stays as it is.' },
  'deep-cut': { id: 'deep-cut', kind: 'WEEK', name: 'Deep Cut', line: 'Do 5 sets of stretch-tagged exercises this week.', unit: 'stretch sets', glyph: 'stretch', adds: 'Many plans already have them. If yours has fewer, add a few at the end of a session.' },
  'back-again': { id: 'back-again', kind: 'WEEK', name: 'Back Again', line: 'A gentle restart: 2 sessions this week.', unit: 'sessions', glyph: 'arrow', adds: null },
  'iron-month': { id: 'iron-month', kind: 'BLOCK', name: 'Iron Month', line: 'Hit your session target in each of the next 4 weeks.', unit: 'weeks', glyph: 'plate', adds: null },
  'hat-trick': { id: 'hat-trick', kind: 'BLOCK', name: 'Hat Trick', line: 'Set 3 new lift records in the next 4 weeks.', unit: 'records', glyph: 'bolt', adds: null },
  'one-more': { id: 'one-more', kind: 'BLOCK', name: 'One More', line: 'Train one more time than in the 4 weeks before.', unit: 'sessions', glyph: 'one', adds: null },
  clockwork: { id: 'clockwork', kind: 'BLOCK', name: 'Clockwork', line: 'Train on the same weekday 4 weeks in a row.', unit: 'weeks', glyph: 'cog', adds: null },
  'long-game': { id: 'long-game', kind: 'QUEST', name: 'The Long Game', line: 'Twelve weeks, three stages: show up, get strong, prove it.', unit: 'stages', glyph: 'peak', adds: null },
};
export const ALL: ChallengeId[] = Object.keys(DEFS) as ChallengeId[];
const WEEKLY: ChallengeId[] = ['no-excuses', 'flawless', 'door-slam', 'record-breaker', 'stranger-danger', 'deep-cut'];
const BLOCKS: ChallengeId[] = ['iron-month', 'hat-trick', 'one-more', 'clockwork'];
export const STAGES = ['Show Your Face', 'Heavy Lifting', 'Receipts'] as const;
const GRACE = 3;

export type Active = { id: ChallengeId; kind: Kind; startDate: string; endDate: string; target: number; /** A number the challenge needs: weekly target, or the sessions in the 4 weeks before. */ per?: number };
export type Done = { id: ChallengeId; kind: Kind; startDate: string; endDate: string; doneAt: number; late?: boolean };
export type Challenges = {
  /** The one main challenge (week, block or quest). */
  active: Active | null;
  /** A day special can run beside it. */
  day: Active | null;
  done: Done[];
  /** Keys the person said no to: a week start, or "d:" and a date. */
  declined: string[];
  /** Everything paused, for illness or injury. */
  paused: boolean;
};
export const emptyChallenges: Challenges = { active: null, day: null, done: [], declined: [], paused: false };

const at = (date: string): Date => { const [y, m, d] = date.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (date: string, n: number): string => { const d = at(date); return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12).getTime()); };
const diffDays = (a: string, b: string): number => Math.round((at(b).getTime() - at(a).getTime()) / 86_400_000);
const weekday = (date: string) => (at(date).getDay() + 6) % 7; // Monday is 0

/** Monday to Sunday around `now`. */
export function weekOf(now: number): { start: string; end: string } {
  const d = new Date(now);
  const back = (d.getDay() + 6) % 7;
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, 12);
  return { start: ymd(s.getTime()), end: addDays(ymd(s.getTime()), 6) };
}
/** Which week it is since 1970, for rotating suggestions. */
const weekIndex = (start: string): number => { const [y, m, d] = start.split('-').map(Number); return Math.floor((Date.UTC(y, m - 1, d) / 86_400_000 + 3) / 7); };

export type Input = { history: DayEntry[]; workouts: Workouts; /** Gym sessions per week in the training plan. */ planSessions: number };

const inRange = (d: string, a: string, b: string) => d >= a && d <= b;
const finished = (inp: Input, a: string, b: string) => Object.values(inp.workouts.sessions).filter((s) => s.finishedAt != null && inRange(s.date, a, b));

/** Days you showed up in the range: a done check-in (gym or run) or a finished workout log. One per day. Lifting challenges do not use this: they read the logged workouts. */
export function sessionDays(inp: Input, a: string, b: string): string[] {
  const out = new Set<string>();
  inp.history.forEach((e) => { if (e.result === 'done' && inRange(e.date, a, b)) out.add(e.date); });
  finished(inp, a, b).forEach((s) => out.add(s.date));
  return [...out].sort();
}
/** Any day you moved. The same as the days you showed up now that runs count. */
function activeDays(inp: Input, a: string, b: string): string[] {
  const out = new Set<string>(sessionDays(inp, a, b));
  inp.history.forEach((e) => { if (e.result === 'done' && inRange(e.date, a, b)) out.add(e.date); });
  return [...out];
}
export const recordsIn = (inp: Input, a: string, b: string): number => finished(inp, a, b).reduce((n, s) => n + s.newPRs.length, 0);

const stretchDone = (s: { exercises: { name: string; sets: unknown[] }[] }) => s.exercises.filter((e) => isStretch(e.name));
function stretchSets(inp: Input, a: string, b: string): number {
  return finished(inp, a, b).reduce((n, s) => n + s.exercises.filter((e) => isStretch(e.name)).reduce((m, e) => m + doneSets(e as never).length, 0), 0);
}
function flawlessSessions(inp: Input, a: string, b: string): number {
  return finished(inp, a, b).filter((s) => { const p = s.exercises.filter((e) => e.planned); return p.length > 0 && p.every((e) => e.done); }).length;
}
/** Exercises logged in the range that were never logged before it. */
function newExercises(inp: Input, a: string, b: string): number {
  const before = new Set<string>();
  Object.values(inp.workouts.sessions).forEach((s) => { if (s.date < a) s.exercises.forEach((e) => { if (e.done || e.sets.length) before.add(e.name.toLowerCase()); }); });
  const now = new Set<string>();
  finished(inp, a, b).forEach((s) => s.exercises.forEach((e) => { if ((e.done || e.sets.length) && !before.has(e.name.toLowerCase())) now.add(e.name.toLowerCase()); }));
  return now.size;
}
const weeksIn = (a: Active) => Math.max(1, Math.round((diffDays(a.startDate, a.endDate) + 1) / 7));
const weekStarts = (a: Active, n = weeksIn(a)) => Array.from({ length: n }, (_, i) => addDays(a.startDate, i * 7));

/** The same weekday trained in the most weeks of the block. */
function clockwork(a: Active, inp: Input): number {
  const per = [0, 0, 0, 0, 0, 0, 0];
  weekStarts(a).forEach((w) => {
    const days = new Set(sessionDays(inp, w, addDays(w, 6)).map(weekday));
    days.forEach((d) => { per[d] += 1; });
  });
  return Math.max(...per);
}
/** First and last day the person has any trace of using the app. */
function firstDate(inp: Input): string | null {
  const all = [...inp.history.map((e) => e.date), ...Object.values(inp.workouts.sessions).map((s) => s.date)].sort();
  return all[0] ?? null;
}

export type Stage = { name: string; need: string; have: string; met: boolean; open: boolean };
/** The three quest stages: each is 4 weeks. Later stages open when the earlier ones are met. */
export function stagesOf(a: Active, inp: Input, now: number): Stage[] {
  const per = a.per ?? 2;
  const win = (i: number) => [addDays(a.startDate, i * 28), addDays(a.startDate, i * 28 + 27)] as const;
  const [s0, e0] = win(0); const [s1, e1] = win(1); const [s2, e2] = win(2);
  const need0 = Math.max(2, Math.round(per * 4 * 0.75));
  const need2 = Math.max(3, Math.round(per * 4 * 0.8));
  const n0 = sessionDays(inp, s0, e0).length; const r1 = recordsIn(inp, s1, e1); const n2 = sessionDays(inp, s2, e2).length; const r2 = recordsIn(inp, s2, e2);
  const m0 = n0 >= need0; const m1 = m0 && r1 >= 4; const m2 = m1 && n2 >= need2 && r2 >= 2;
  const today = ymd(now);
  return [
    { name: STAGES[0], need: `${need0} sessions in 4 weeks`, have: `${Math.min(n0, need0)} of ${need0}`, met: m0, open: today >= s0 },
    { name: STAGES[1], need: '4 new records in 4 weeks', have: `${Math.min(r1, 4)} of 4`, met: m1, open: m0 },
    { name: STAGES[2], need: `${need2} sessions and 2 records in 4 weeks`, have: `${Math.min(n2, need2)} sessions, ${Math.min(r2, 2)} of 2 records`, met: m2, open: m1 },
  ];
}

export function progressOf(c: Active, inp: Input, now = Date.now()): number {
  const { startDate: a, endDate: b } = c;
  switch (c.id) {
    case 'record-breaker': case 'hat-trick': return recordsIn(inp, a, b);
    case 'deep-cut': return stretchSets(inp, a, b);
    case 'flawless': return flawlessSessions(inp, a, b);
    case 'stranger-danger': return newExercises(inp, a, b);
    case 'door-slam': return sessionDays(inp, a, addDays(a, 2)).length;
    case 'clean-slate': case 'still-here': return activeDays(inp, a, b).length ? 1 : 0;
    case 'long-way-down': return new Set(finished(inp, a, b).flatMap((s) => stretchDone(s).filter((e) => e.sets.length).map((e) => e.name))).size;
    case 'iron-month': return weekStarts(c).filter((w) => sessionDays(inp, w, addDays(w, 6)).length >= (c.per ?? 1)).length;
    case 'clockwork': return clockwork(c, inp);
    case 'long-game': return stagesOf(c, inp, now).filter((s) => s.met).length;
    default: return sessionDays(inp, a, b).length;
  }
}

/** The sessions asked for: what the plan has, lowered to what you did lately when that is less, never under 1. */
export function sprintTarget(inp: Input, now: number): number {
  const w = weekOf(now);
  const recent = sessionDays(inp, addDays(w.start, -28), addDays(w.start, -1)).length;
  const plan = Math.max(1, Math.min(7, Math.round(inp.planSessions) || 1));
  return recent === 0 ? Math.min(plan, 2) : Math.min(plan, Math.max(Math.ceil(recent / 4), 1));
}

/** True when you did nothing in the 14 days before this week and you have used the app before. */
export function needsComeback(inp: Input, now: number): boolean {
  const w = weekOf(now);
  const ever = inp.history.length > 0 || Object.keys(inp.workouts.sessions).length > 0;
  return ever && sessionDays(inp, addDays(w.start, -14), addDays(w.start, -1)).length === 0;
}

export type Offer = Active;

export function offerFor(id: ChallengeId, inp: Input, now: number): Offer {
  const w = weekOf(now);
  const kind = DEFS[id].kind;
  const t = sprintTarget(inp, now);
  const today = ymd(now);
  const base = { id, kind, startDate: w.start, endDate: w.end };
  switch (id) {
    case 'clean-slate': case 'still-here': return { id, kind, startDate: today, endDate: today, target: 1 };
    case 'long-way-down': return { id, kind, startDate: today, endDate: today, target: 3 };
    case 'record-breaker': case 'back-again': return { ...base, target: 2 };
    case 'door-slam': return { ...base, target: Math.min(2, t) };
    case 'stranger-danger': return { ...base, target: 2 };
    case 'deep-cut': return { ...base, target: 5 };
    case 'iron-month': return { ...base, endDate: addDays(w.start, 27), target: 4, per: t };
    case 'hat-trick': return { ...base, endDate: addDays(w.start, 27), target: 3 };
    case 'one-more': { const prev = sessionDays(inp, addDays(w.start, -28), addDays(w.start, -1)).length; return { ...base, endDate: addDays(w.start, 27), target: Math.max(2, prev + 1), per: prev }; }
    case 'clockwork': return { ...base, endDate: addDays(w.start, 27), target: 4 };
    case 'long-game': return { ...base, endDate: addDays(w.start, 83), target: 3, per: t };
    default: return { ...base, target: t };
  }
}

const sessionsEver = (inp: Input) => Object.keys(inp.workouts.sessions).length + inp.history.filter((e) => e.result === 'done').length;

/** The main one the app suggests this week, or null when there is nothing to offer. */
export function suggest(c: Challenges, inp: Input, now: number): Offer | null {
  if (c.paused || c.active) return null;
  const w = weekOf(now);
  if (c.declined.includes(w.start)) return null;
  // Already finished one this week: do not offer another.
  if (c.done.some((d) => d.kind !== 'DAY' && d.startDate === w.start)) return null;
  if (needsComeback(inp, now)) return offerFor('back-again', inp, now);
  const k = weekIndex(w.start);
  if (k % 4 === 0 && sessionsEver(inp) >= 6) {
    const blocksDone = c.done.filter((d) => d.kind === 'BLOCK').length;
    if (blocksDone >= 2 && !c.done.some((d) => d.id === 'long-game')) return offerFor('long-game', inp, now);
    return offerFor(BLOCKS[(k / 4) % 4 | 0], inp, now);
  }
  const wk: ChallengeId[] = ['no-excuses', 'flawless', 'no-excuses', 'record-breaker'];
  const pick = wk[k % 4];
  return offerFor(pick === 'record-breaker' && sessionsEver(inp) < 6 ? 'no-excuses' : pick, inp, now);
}

/** A day special for today, when there is one: the 1st of a month, or a milestone day with the app. */
export function suggestDay(c: Challenges, inp: Input, now: number): Offer | null {
  if (c.paused || c.day) return null;
  const today = ymd(now);
  if (c.declined.includes(`d:${today}`) || c.done.some((d) => d.kind === 'DAY' && d.startDate === today)) return null;
  const first = firstDate(inp);
  const n = first ? diffDays(first, today) + 1 : 0;
  if ([30, 100, 365].includes(n)) return offerFor('still-here', inp, now);
  if (at(today).getDate() === 1) return offerFor('clean-slate', inp, now);
  return null;
}

export type Group = { title: string; offers: Offer[] };
/** The "pick one yourself" list, grouped by length. Only what can still be done. */
export function menu(c: Challenges, inp: Input, now: number): Group[] {
  const wd = weekday(ymd(now));
  const week = WEEKLY.filter((id) => !(id === 'door-slam' && wd > 2)).concat('back-again').map((id) => offerFor(id, inp, now));
  const groups: Group[] = [];
  if (!c.active) {
    groups.push({ title: 'This week', offers: week });
    groups.push({ title: 'Four weeks', offers: BLOCKS.map((id) => offerFor(id, inp, now)) });
    groups.push({ title: 'Twelve weeks', offers: [offerFor('long-game', inp, now)] });
  }
  if (!c.day) groups.push({ title: 'Today only', offers: [offerFor('long-way-down', inp, now)] });
  return groups;
}

export const accept = (c: Challenges, o: Offer): Challenges => (o.kind === 'DAY' ? { ...c, day: o } : { ...c, active: o });
export const decline = (c: Challenges, now: number): Challenges => {
  const w = weekOf(now).start;
  return c.declined.includes(w) ? c : { ...c, declined: [...c.declined, w].slice(-16) };
};
export const declineDay = (c: Challenges, now: number): Challenges => {
  const k = `d:${ymd(now)}`;
  return c.declined.includes(k) ? c : { ...c, declined: [...c.declined, k].slice(-16) };
};
export const dropActive = (c: Challenges): Challenges => ({ ...c, active: null });
export const dropDay = (c: Challenges): Challenges => ({ ...c, day: null });
export const setPaused = (c: Challenges, paused: boolean): Challenges => ({ ...c, paused, active: paused ? null : c.active, day: paused ? null : c.day });

/** Days after the end that a block or quest can still be finished. A badge earned then carries a small "late" mark. */
const graceFor = (a: Active) => (a.kind === 'BLOCK' || a.kind === 'QUEST' ? GRACE : 0);

function settle(a: Active | null, inp: Input, now: number): { keep: Active | null; done: Done | null } {
  if (!a) return { keep: null, done: null };
  const today = ymd(now);
  if (progressOf(a, inp, now) >= a.target) {
    const late = today > a.endDate;
    return { keep: null, done: { id: a.id, kind: a.kind, startDate: a.startDate, endDate: a.endDate, doneAt: now, ...(late ? { late: true } : {}) } };
  }
  return { keep: today > addDays(a.endDate, graceFor(a)) ? null : a, done: null };
}

/**
 * Looks at the active challenges. Finished: moves to done and says which. Time over without finishing: drops quietly,
 * with no penalty, and the next one is offered as usual. A done challenge is kept forever.
 */
export function reconcile(c: Challenges, inp: Input, now: number): { next: Challenges; completed: Done | null } {
  const m = settle(c.active, inp, now);
  const d = settle(c.day, inp, now);
  if (m.keep === c.active && d.keep === c.day) return { next: c, completed: null };
  const fresh = [m.done, d.done].filter((x): x is Done => !!x);
  const done = fresh.length ? [...c.done.filter((x) => !fresh.some((f) => f.id === x.id && f.startDate === x.startDate)), ...fresh] : c.done;
  return { next: { ...c, active: m.keep, day: d.keep, done }, completed: fresh[0] ?? null };
}

export const earnedIds = (c: Challenges): ChallengeId[] => ALL.filter((id) => c.done.some((d) => d.id === id));
export const timesDone = (c: Challenges, id: ChallengeId): number => c.done.filter((d) => d.id === id).length;

/** "3 of 4 sessions", or "1 away" wording for the card. */
export function lineOf(a: Active, inp: Input, now = Date.now()): { done: number; text: string; pct: number; away: string } {
  const done = Math.min(a.target, progressOf(a, inp, now));
  const left = a.target - done;
  return { done, text: `${done} of ${a.target} ${DEFS[a.id].unit}`, pct: (done / a.target) * 100, away: left <= 0 ? 'Done' : left === 1 ? '1 away' : `${left} to go` };
}

export function daysLeft(a: Active, now: number): number {
  return Math.max(0, diffDays(ymd(now), a.endDate));
}
/** True when it is past the end but still inside the grace days. */
export const inGrace = (a: Active, now: number): boolean => ymd(now) > a.endDate && ymd(now) <= addDays(a.endDate, graceFor(a));

/** Real numbers for a poster: sessions and records in the range of a finished challenge. */
export function posterStats(d: Done, inp: Input): { sessions: number; records: number; weeks: number } {
  return { sessions: sessionDays(inp, d.startDate, d.endDate).length, records: recordsIn(inp, d.startDate, d.endDate), weeks: Math.max(1, Math.round((diffDays(d.startDate, d.endDate) + 1) / 7)) };
}

/** Should a last-day reminder be scheduled? Only when you are 1 or 2 away and there is a day or more left today. */
export function reminderFor(a: Active | null, inp: Input, now: number): { at: number; body: string } | null {
  if (!a || a.kind === 'DAY') return null;
  const left = a.target - progressOf(a, inp, now);
  if (left < 1 || left > 2) return null;
  const [y, m, d] = a.endDate.split('-').map(Number);
  const when = new Date(y, m - 1, d, 17, 30).getTime();
  if (when <= now) return null;
  return { at: when, body: `${DEFS[a.id].name}: ${left === 1 ? '1 away' : '2 away'}. Today is the last day.` };
}

export function load(raw: string | null): Challenges {
  try {
    const x = raw ? JSON.parse(raw) : null;
    if (!x || typeof x !== 'object') return emptyChallenges;
    const ok = (id: unknown): id is ChallengeId => typeof id === 'string' && id in DEFS;
    const act = (v: any): Active | null => (v && ok(v.id) && typeof v.startDate === 'string' && typeof v.endDate === 'string' && Number(v.target) >= 1
      ? { id: v.id, kind: DEFS[v.id as ChallengeId].kind, startDate: v.startDate, endDate: v.endDate, target: Number(v.target), ...(Number.isFinite(Number(v.per)) && v.per != null ? { per: Number(v.per) } : {}) }
      : null);
    const done: Done[] = Array.isArray(x.done)
      ? x.done.filter((d: any) => d && ok(d.id) && typeof d.startDate === 'string').map((d: any) => ({ id: d.id, kind: DEFS[d.id as ChallengeId].kind, startDate: d.startDate, endDate: String(d.endDate ?? d.startDate), doneAt: Number(d.doneAt) || 0, ...(d.late ? { late: true } : {}) }))
      : [];
    const a = act(x.active);
    const day = act(x.day);
    return { active: a && a.kind !== 'DAY' ? a : null, day: day && day.kind === 'DAY' ? day : null, done, declined: Array.isArray(x.declined) ? x.declined.filter((s: unknown) => typeof s === 'string') : [], paused: x.paused === true };
  } catch {
    return emptyChallenges;
  }
}
