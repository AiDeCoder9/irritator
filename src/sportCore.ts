// The Sport profile: how a person trains when they pick a sport. No event date here, so it is for people who train as a hobby.
// Competition mode will add an `event` on top of the same profile. Pure logic only; storage is in sport.ts.

export type SportId = 'powerlifting' | 'bodybuilding' | 'running' | 'crossfit' | 'combat';
export const SPORTS: SportId[] = ['powerlifting', 'bodybuilding', 'running', 'crossfit', 'combat'];
export type Level = 'new' | 'some' | 'experienced';
export const LEVELS: Level[] = ['new', 'some', 'experienced'];
export type LiftId = 'squat' | 'bench' | 'deadlift' | 'press' | 'clean' | 'snatch' | 'jerk' | 'frontSquat';
export const LIFT_IDS: LiftId[] = ['squat', 'bench', 'deadlift', 'press', 'clean', 'snatch', 'jerk', 'frontSquat'];
export type Max = { kg: number; reps: number; rpe?: number; date: string; src: 'log' | 'typed' | 'test' };

export type SportProfile = {
  sport: SportId;
  since: number;
  level: Level;
  /** A coach or class sets the sessions. The app logs, counts and guards, and never changes sessions. */
  trackOnly: boolean;
  /** Two short strength days beside the main sport (a runner or a fighter). */
  alsoLift: boolean;
  pl?: { method: 'recommended' | 'linear' | 'rpe' | 'wave'; tmPct: 0.85 | 0.9; maxes: Partial<Record<LiftId, Max>> };
  bb?: { phase: 'build' | 'maintain' | 'lean'; sorenessCheck: boolean };
  run?: { focus: 'fitness' | '5k' | '10k' | 'half' | 'marathon'; weeklyKm: number; longestKm: number; recent?: { km: number; sec: number; date: string }; hurtRecently: boolean };
  cf?: { scale: 'beginner' | 'intermediate' | 'rx'; skills: string[]; kit: string[]; ownProgramming: boolean };
  combat?: { style: CombatStyle; classDays: number[]; sparring: 'none' | 'light' | 'hard'; belts: { date: string; rank: string }[] };
};
export type CombatStyle = 'boxing' | 'kickboxing' | 'muaythai' | 'bjj' | 'mma' | 'wrestling' | 'judo' | 'karate' | 'other';
export const COMBAT_STYLES: CombatStyle[] = ['boxing', 'kickboxing', 'muaythai', 'bjj', 'mma', 'wrestling', 'judo', 'karate', 'other'];

/** Competition mode's part. Kept here so the two features share one store. Fields are checked loosely on load. */
export type Competition = {
  id: string;
  name: string;
  date: string;
  weightClass?: { limitKg: number; weighIn: '2h' | '24h' } | null;
  goal?: { kind: 'total' | 'time' | 'finish' | 'score'; value?: number } | null;
  attempts?: Partial<Record<LiftId, [number, number, number]>>;
};

export type SportStore = {
  /** null means the general app, exactly as before. */
  profile: SportProfile | null;
  event: Competition | null;
  past: { event: Competition; result?: string }[];
  safety: { headFlagAt: number | null; clearedAt: number | null };
};

export const KEEP_PAST = 10;
export const emptyStore = (): SportStore => ({ profile: null, event: null, past: [], safety: { headFlagAt: null, clearedAt: null } });

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown, d: number, lo = 0, hi = 1e6) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
const pick = <T extends string>(x: unknown, all: readonly T[], d: T): T => (all.includes(x as T) ? (x as T) : d);
const strs = (x: unknown, max = 20): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string').slice(0, max) : []);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function maxes(x: unknown): Partial<Record<LiftId, Max>> {
  const out: Partial<Record<LiftId, Max>> = {};
  if (!isObj(x)) return out;
  for (const id of LIFT_IDS) {
    const m = x[id];
    if (!isObj(m) || typeof m.kg !== 'number' || !(m.kg > 0) || m.kg > 600) continue;
    out[id] = {
      kg: m.kg, reps: Math.round(num(m.reps, 1, 1, 30)),
      ...(typeof m.rpe === 'number' && m.rpe >= 5 && m.rpe <= 10 ? { rpe: m.rpe } : {}),
      date: typeof m.date === 'string' && DATE.test(m.date) ? m.date : '1970-01-01',
      src: pick(m.src, ['log', 'typed', 'test'] as const, 'typed'),
    };
  }
  return out;
}

export function normalizeProfile(x: unknown): SportProfile | null {
  if (!isObj(x) || !SPORTS.includes(x.sport as SportId)) return null; // an unknown sport is ignored, not guessed
  const p: SportProfile = {
    sport: x.sport as SportId, since: num(x.since, 0), level: pick(x.level, LEVELS, 'new'),
    trackOnly: x.trackOnly === true, alsoLift: x.alsoLift === true,
  };
  if (p.sport === 'powerlifting') {
    const s = isObj(x.pl) ? x.pl : {};
    p.pl = { method: pick(s.method, ['recommended', 'linear', 'rpe', 'wave'] as const, 'recommended'), tmPct: s.tmPct === 0.85 ? 0.85 : 0.9, maxes: maxes(s.maxes) };
  }
  if (p.sport === 'bodybuilding') {
    const s = isObj(x.bb) ? x.bb : {};
    p.bb = { phase: pick(s.phase, ['build', 'maintain', 'lean'] as const, 'build'), sorenessCheck: s.sorenessCheck !== false };
  }
  if (p.sport === 'running') {
    const s = isObj(x.run) ? x.run : {};
    const r = isObj(s.recent) && typeof s.recent.km === 'number' && typeof s.recent.sec === 'number' && s.recent.km > 0 && s.recent.sec > 0
      ? { km: num(s.recent.km, 5, 0.1, 250), sec: num(s.recent.sec, 1800, 30, 1e6), date: typeof s.recent.date === 'string' && DATE.test(s.recent.date) ? s.recent.date : '1970-01-01' } : undefined;
    p.run = { focus: pick(s.focus, ['fitness', '5k', '10k', 'half', 'marathon'] as const, 'fitness'), weeklyKm: num(s.weeklyKm, 0, 0, 400), longestKm: num(s.longestKm, 0, 0, 250), hurtRecently: s.hurtRecently === true, ...(r ? { recent: r } : {}) };
  }
  if (p.sport === 'crossfit') {
    const s = isObj(x.cf) ? x.cf : {};
    // A box that programs for you is the default, so own programming is opt-in.
    p.cf = { scale: pick(s.scale, ['beginner', 'intermediate', 'rx'] as const, 'beginner'), skills: strs(s.skills), kit: strs(s.kit), ownProgramming: s.ownProgramming === true };
  }
  if (p.sport === 'combat') {
    const s = isObj(x.combat) ? x.combat : {};
    const days = Array.isArray(s.classDays) ? [...new Set(s.classDays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
    const belts = (Array.isArray(s.belts) ? s.belts : []).filter(isObj).map((b) => ({ date: typeof b.date === 'string' && DATE.test(b.date) ? b.date : '', rank: typeof b.rank === 'string' ? b.rank.trim().slice(0, 40) : '' })).filter((b) => b.date && b.rank).slice(-30);
    p.combat = { style: pick(s.style, COMBAT_STYLES, 'other'), classDays: days, sparring: pick(s.sparring, ['none', 'light', 'hard'] as const, 'none'), belts };
  }
  return p;
}

function normalizeEvent(x: unknown): Competition | null {
  if (!isObj(x) || typeof x.date !== 'string' || !DATE.test(x.date)) return null;
  const wc = isObj(x.weightClass) && typeof x.weightClass.limitKg === 'number' && x.weightClass.limitKg > 0
    ? { limitKg: x.weightClass.limitKg, weighIn: x.weightClass.weighIn === '24h' ? ('24h' as const) : ('2h' as const) } : null;
  const g = isObj(x.goal) && ['total', 'time', 'finish', 'score'].includes(x.goal.kind as string)
    ? { kind: x.goal.kind as 'total' | 'time' | 'finish' | 'score', ...(typeof x.goal.value === 'number' ? { value: x.goal.value } : {}) } : null;
  return { id: typeof x.id === 'string' ? x.id : x.date, name: typeof x.name === 'string' ? x.name.slice(0, 60) : 'My event', date: x.date, weightClass: wc, goal: g,
    ...(isObj(x.attempts) ? { attempts: x.attempts as Competition['attempts'] } : {}) };
}

export function normalizeStore(x: unknown): SportStore {
  const base = emptyStore();
  if (!isObj(x)) return base;
  const profile = normalizeProfile(x.profile);
  const past = (Array.isArray(x.past) ? x.past : []).flatMap((p) => {
    const e = isObj(p) ? normalizeEvent(p.event) : null;
    return e ? [{ event: e, ...(isObj(p) && typeof p.result === 'string' ? { result: p.result.slice(0, 200) } : {}) }] : [];
  }).slice(-KEEP_PAST);
  const s = isObj(x.safety) ? x.safety : {};
  // An event without a profile has nothing to build on, so it is dropped.
  return { profile, event: profile ? normalizeEvent(x.event) : null, past,
    safety: { headFlagAt: typeof s.headFlagAt === 'number' ? s.headFlagAt : null, clearedAt: typeof s.clearedAt === 'number' ? s.clearedAt : null } };
}

/** The profile a person gets when they pick a sport, before the setup questions are answered. */
export function newProfile(sport: SportId, now: number): SportProfile {
  // Class sports start as track only: the coach or class plans them.
  const p = normalizeProfile({ sport, since: now, level: 'new', trackOnly: sport === 'combat' || sport === 'crossfit' });
  return p as SportProfile;
}

export const setProfile = (s: SportStore, p: SportProfile | null): SportStore => (p ? { ...s, profile: p } : { ...emptyStore(), past: s.past });
/** Turning the sport off keeps logs elsewhere; only the profile and the event go. */
export const clearSport = (s: SportStore): SportStore => ({ ...s, profile: null, event: null });

/** Concussion guard: after head symptoms, sparring suggestions stay hidden until the person says a doctor cleared them. */
export const headFlagged = (s: SportStore) => s.safety.headFlagAt != null && (s.safety.clearedAt == null || s.safety.clearedAt < s.safety.headFlagAt);
export const flagHead = (s: SportStore, now: number): SportStore => ({ ...s, safety: { ...s.safety, headFlagAt: now } });
export const clearHead = (s: SportStore, now: number): SportStore => ({ ...s, safety: { ...s.safety, clearedAt: now } });
