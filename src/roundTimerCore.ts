// Round timer: rounds of work and rest, for boxing, MMA, Muay Thai, BJJ, Tabata and EMOM. Pure.
// The clock is a start time plus seconds already used, so a locked phone or a closed app never loses the place.

export type Preset = { id: string; name: string; workSec: number; restSec: number; rounds: number };
export const PRESETS: Preset[] = [
  { id: 'boxing', name: 'Boxing', workSec: 180, restSec: 60, rounds: 6 },
  { id: 'muaythai', name: 'Muay Thai', workSec: 180, restSec: 60, rounds: 5 },
  { id: 'mma', name: 'MMA', workSec: 300, restSec: 60, rounds: 3 },
  { id: 'bjj', name: 'BJJ rolling', workSec: 300, restSec: 60, rounds: 6 },
  { id: 'tabata', name: 'Tabata', workSec: 20, restSec: 10, rounds: 8 },
  { id: 'emom', name: 'EMOM', workSec: 60, restSec: 0, rounds: 10 },
];
export const GET_READY_SEC = 10;
export const LIMITS = { workSec: [10, 1200], restSec: [0, 600], rounds: [1, 30] } as const;

export type Phase = { kind: 'ready' | 'work' | 'rest'; sec: number; round: number };
export type Setup = { workSec: number; restSec: number; rounds: number };

const clamp = (n: number, [lo, hi]: readonly [number, number] | readonly number[]) => Math.min(hi, Math.max(lo, Math.round(n)));
export const clean = (s: Setup): Setup => ({ workSec: clamp(s.workSec, LIMITS.workSec), restSec: clamp(s.restSec, LIMITS.restSec), rounds: clamp(s.rounds, LIMITS.rounds) });

/** Get ready, then work and rest for each round. No rest after the last round. */
export function schedule(s: Setup): Phase[] {
  const c = clean(s);
  const out: Phase[] = [{ kind: 'ready', sec: GET_READY_SEC, round: 0 }];
  for (let r = 1; r <= c.rounds; r++) {
    out.push({ kind: 'work', sec: c.workSec, round: r });
    if (r < c.rounds && c.restSec > 0) out.push({ kind: 'rest', sec: c.restSec, round: r });
  }
  return out;
}
export const totalSec = (ph: Phase[]) => ph.reduce((a, p) => a + p.sec, 0);

export type Where = { index: number; left: number; done: boolean; phase: Phase };
/** Which phase `elapsed` seconds into the session falls in, and how many seconds are left in it. */
export function whereAt(ph: Phase[], elapsed: number): Where {
  let t = Math.max(0, elapsed);
  for (let i = 0; i < ph.length; i++) {
    if (t < ph[i].sec) return { index: i, left: Math.ceil(ph[i].sec - t), done: false, phase: ph[i] };
    t -= ph[i].sec;
  }
  return { index: ph.length - 1, left: 0, done: true, phase: ph[ph.length - 1] };
}
/** Seconds from the start to the end of each phase: when to ring a bell. */
export const bellTimes = (ph: Phase[]): number[] => ph.reduce<number[]>((a, p) => [...a, (a[a.length - 1] ?? 0) + p.sec], []);

export type Clock = { startedAt: number | null; used: number };
export const idle = (): Clock => ({ startedAt: null, used: 0 });
export const elapsedOf = (c: Clock, now: number) => c.used + (c.startedAt != null ? Math.max(0, (now - c.startedAt) / 1000) : 0);
export const start = (c: Clock, now: number): Clock => (c.startedAt != null ? c : { ...c, startedAt: now });
export const pause = (c: Clock, now: number): Clock => (c.startedAt == null ? c : { startedAt: null, used: elapsedOf(c, now) });

/** The work rounds actually finished by `elapsed`, and the minutes spent. The "get ready" time is not counted. */
export function finished(ph: Phase[], elapsed: number): { rounds: number; minutes: number } {
  let t = Math.max(0, elapsed), rounds = 0, work = 0;
  for (const p of ph) {
    const used = Math.min(p.sec, t);
    t -= used;
    if (p.kind === 'work') { work += used; if (used >= p.sec) rounds++; }
    if (p.kind !== 'ready') work += 0;
    if (t <= 0) break;
  }
  const total = Math.max(0, elapsed - GET_READY_SEC);
  return { rounds, minutes: Math.max(work > 0 ? 1 : 0, Math.round(total / 60)) };
}
