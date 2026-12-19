// CrossFit-style workouts: movements, benchmarks, scores, and comparing a repeat. Pure.
import type { WodEntry, WodFormat, WodMove, WodScore } from './sportLogCore';

export type Kit = 'barbell' | 'dumbbell' | 'kettlebell' | 'pullupbar' | 'rower' | 'box' | 'rope' | 'wallball' | 'rings' | 'bike';
export const KITS: Kit[] = ['barbell', 'dumbbell', 'kettlebell', 'pullupbar', 'rower', 'box', 'rope', 'wallball', 'rings', 'bike'];
export const KIT_LABEL: Record<Kit, string> = { barbell: 'Barbell', dumbbell: 'Dumbbells', kettlebell: 'Kettlebell', pullupbar: 'Pull-up bar', rower: 'Rower', box: 'Box', rope: 'Jump rope', wallball: 'Wall ball', rings: 'Rings', bike: 'Bike' };

export type Skill = 'basic' | 'inter' | 'adv';
export type Movement = { name: string; skill: Skill; kit: Kit[]; /** Easier version for scaling. */ scale?: string; /** Reps in a typical set at this skill. */ reps: [number, number]; weighted?: boolean };

export const MOVES: Movement[] = [
  { name: 'Air squat', skill: 'basic', kit: [], reps: [10, 30] },
  { name: 'Push-up', skill: 'basic', kit: [], reps: [8, 25], scale: 'Knee push-up' },
  { name: 'Sit-up', skill: 'basic', kit: [], reps: [10, 30] },
  { name: 'Lunge', skill: 'basic', kit: [], reps: [10, 24] },
  { name: 'Burpee', skill: 'basic', kit: [], reps: [5, 15], scale: 'Step-back burpee' },
  { name: 'Mountain climber', skill: 'basic', kit: [], reps: [20, 40] },
  { name: 'Jumping jack', skill: 'basic', kit: [], reps: [20, 50] },
  { name: 'Run 200 m', skill: 'basic', kit: [], reps: [1, 4] },
  { name: 'Box step-up', skill: 'basic', kit: ['box'], reps: [10, 20] },
  { name: 'Box jump', skill: 'inter', kit: ['box'], reps: [5, 15], scale: 'Step-up' },
  { name: 'Kettlebell swing', skill: 'basic', kit: ['kettlebell'], reps: [10, 25], weighted: true },
  { name: 'Goblet squat', skill: 'basic', kit: ['kettlebell', 'dumbbell'], reps: [8, 20], weighted: true },
  { name: 'Dumbbell thruster', skill: 'basic', kit: ['dumbbell'], reps: [8, 20], weighted: true },
  { name: 'Dumbbell snatch', skill: 'inter', kit: ['dumbbell'], reps: [6, 16], weighted: true },
  { name: 'Dumbbell row', skill: 'basic', kit: ['dumbbell'], reps: [8, 20], weighted: true },
  { name: 'Wall ball', skill: 'basic', kit: ['wallball'], reps: [10, 25], weighted: true },
  { name: 'Row (calories)', skill: 'basic', kit: ['rower'], reps: [8, 20] },
  { name: 'Bike (calories)', skill: 'basic', kit: ['bike'], reps: [8, 20] },
  { name: 'Ring row', skill: 'basic', kit: ['rings'], reps: [8, 20] },
  { name: 'Pull-up', skill: 'inter', kit: ['pullupbar'], reps: [3, 15], scale: 'Ring row or banded pull-up' },
  { name: 'Toes to bar', skill: 'inter', kit: ['pullupbar'], reps: [3, 15], scale: 'Hanging knee raise' },
  { name: 'Single-under', skill: 'basic', kit: ['rope'], reps: [30, 100] },
  { name: 'Double-under', skill: 'inter', kit: ['rope'], reps: [15, 60], scale: 'Single-unders, double the reps' },
  { name: 'Deadlift', skill: 'basic', kit: ['barbell'], reps: [5, 15], weighted: true },
  { name: 'Front squat', skill: 'inter', kit: ['barbell'], reps: [5, 15], weighted: true },
  { name: 'Overhead squat', skill: 'adv', kit: ['barbell'], reps: [3, 12], weighted: true, scale: 'Front squat' },
  { name: 'Shoulder press', skill: 'basic', kit: ['barbell', 'dumbbell'], reps: [5, 15], weighted: true },
  { name: 'Push press', skill: 'inter', kit: ['barbell'], reps: [5, 15], weighted: true },
  { name: 'Thruster', skill: 'inter', kit: ['barbell'], reps: [5, 21], weighted: true },
  { name: 'Power clean', skill: 'inter', kit: ['barbell'], reps: [3, 12], weighted: true },
  { name: 'Hang power snatch', skill: 'adv', kit: ['barbell'], reps: [3, 10], weighted: true, scale: 'Dumbbell snatch' },
  { name: 'Clean and jerk', skill: 'adv', kit: ['barbell'], reps: [3, 10], weighted: true, scale: 'Power clean and push press' },
  { name: 'Handstand push-up', skill: 'adv', kit: [], reps: [3, 15], scale: 'Pike push-up' },
  { name: 'Muscle-up', skill: 'adv', kit: ['rings', 'pullupbar'], reps: [1, 8], scale: 'Pull-up and dip' },
  { name: 'Pistol squat', skill: 'adv', kit: [], reps: [3, 12], scale: 'Squat to a box' },
];
export const moveByName = (n: string) => MOVES.find((m) => m.name.toLowerCase() === n.toLowerCase());

export const FORMAT_LABEL: Record<WodFormat, string> = { amrap: 'AMRAP', fortime: 'For time', emom: 'EMOM', intervals: 'Intervals', strength: 'Strength', other: 'Other' };

export type Benchmark = { name: string; format: WodFormat; capMin?: number; moves: WodMove[]; blurb: string };
export const BENCHMARKS: Benchmark[] = [
  { name: 'Fran', format: 'fortime', blurb: '21-15-9 thrusters and pull-ups', moves: [{ name: 'Thruster', reps: 45 }, { name: 'Pull-up', reps: 45 }] },
  { name: 'Cindy', format: 'amrap', capMin: 20, blurb: 'AMRAP 20: 5 pull-ups, 10 push-ups, 15 air squats', moves: [{ name: 'Pull-up', reps: 5 }, { name: 'Push-up', reps: 10 }, { name: 'Air squat', reps: 15 }] },
  { name: 'Helen', format: 'fortime', blurb: '3 rounds: 400 m run, 21 kettlebell swings, 12 pull-ups', moves: [{ name: 'Run 200 m', reps: 2 }, { name: 'Kettlebell swing', reps: 21 }, { name: 'Pull-up', reps: 12 }] },
  { name: 'Diane', format: 'fortime', blurb: '21-15-9 deadlifts and handstand push-ups', moves: [{ name: 'Deadlift', reps: 45 }, { name: 'Handstand push-up', reps: 45 }] },
  { name: 'Grace', format: 'fortime', blurb: '30 clean and jerks', moves: [{ name: 'Clean and jerk', reps: 30 }] },
  { name: 'Karen', format: 'fortime', blurb: '150 wall balls', moves: [{ name: 'Wall ball', reps: 150 }] },
  { name: 'Annie', format: 'fortime', blurb: '50-40-30-20-10 double-unders and sit-ups', moves: [{ name: 'Double-under', reps: 150 }, { name: 'Sit-up', reps: 150 }] },
  { name: 'Mary', format: 'amrap', capMin: 20, blurb: 'AMRAP 20: 5 handstand push-ups, 10 pistols, 15 pull-ups', moves: [{ name: 'Handstand push-up', reps: 5 }, { name: 'Pistol squat', reps: 10 }, { name: 'Pull-up', reps: 15 }] },
  { name: 'Chelsea', format: 'emom', capMin: 30, blurb: 'EMOM 30: 5 pull-ups, 10 push-ups, 15 air squats', moves: [{ name: 'Pull-up', reps: 5 }, { name: 'Push-up', reps: 10 }, { name: 'Air squat', reps: 15 }] },
];

/** A readable score. */
export function scoreText(s: WodScore): string {
  switch (s.kind) {
    case 'time': return `${Math.floor(s.sec / 60)}:${String(Math.round(s.sec % 60)).padStart(2, '0')}`;
    case 'rounds': return s.reps > 0 ? `${s.rounds} rounds + ${s.reps}` : `${s.rounds} rounds`;
    case 'reps': return `${s.n} reps`;
    case 'load': return `${s.kg} kg`;
    case 'cal': return `${s.n} cal`;
    default: return 'No score';
  }
}
/** Turns "12:30", "5+10" or "120" into a score for the format. Null when it does not parse. */
export function parseScore(format: WodFormat, text: string): WodScore | null {
  const t = text.trim();
  if (!t) return { kind: 'none' };
  if (format === 'fortime') {
    const m = /^(\d{1,3}):(\d{1,2})$/.exec(t);
    if (m && Number(m[2]) < 60) return { kind: 'time', sec: Number(m[1]) * 60 + Number(m[2]) };
    return /^\d{1,3}$/.test(t) ? { kind: 'time', sec: Number(t) * 60 } : null;
  }
  if (format === 'amrap') {
    const m = /^(\d{1,3})(?:\s*\+\s*(\d{1,4}))?$/.exec(t);
    return m ? { kind: 'rounds', rounds: Number(m[1]), reps: Number(m[2] ?? 0) } : null;
  }
  if (format === 'strength') { const n = Number(t.replace(',', '.')); return Number.isFinite(n) && n > 0 && n <= 1000 ? { kind: 'load', kg: n } : null; }
  return /^\d{1,5}$/.test(t) ? { kind: 'reps', n: Number(t) } : null;
}
/** Better is true when `a` beats `b`. Lower time wins; more rounds or reps or load wins. Different kinds cannot be compared. */
export function better(a: WodScore, b: WodScore): boolean | null {
  if (a.kind !== b.kind || a.kind === 'none') return null;
  if (a.kind === 'time' && b.kind === 'time') return a.sec < b.sec;
  if (a.kind === 'rounds' && b.kind === 'rounds') return a.rounds * 10000 + a.reps > b.rounds * 10000 + b.reps;
  if (a.kind === 'reps' && b.kind === 'reps') return a.n > b.n;
  if (a.kind === 'load' && b.kind === 'load') return a.kg > b.kg;
  if (a.kind === 'cal' && b.kind === 'cal') return a.n > b.n;
  return null;
}
/** Earlier results of the same benchmark and scale, newest first, with whether the latest is a best. */
export function benchmarkHistory(es: WodEntry[], name: string): { entries: WodEntry[]; best: WodEntry | null } {
  const list = es.filter((e) => e.benchmark?.toLowerCase() === name.toLowerCase() && e.score.kind !== 'none').reverse();
  let best: WodEntry | null = null;
  for (const e of list) if (e.rx && (!best || better(e.score, best.score))) best = e;
  return { entries: list, best };
}
export const wods = (es: { t: string }[]) => es.filter((e): e is WodEntry => e.t === 'wod');
/** A one-line summary of the movements. */
export const movesText = (ms: WodMove[]) => ms.map((m) => `${m.reps ? `${m.reps} ` : ''}${m.name}${m.kg ? ` (${m.kg} kg)` : ''}${m.scaled ? ' (scaled)' : ''}`).join(', ');
export const hasKit = (m: Movement, kit: Kit[]) => m.kit.length === 0 || m.kit.some((k) => kit.includes(k));

/** Turns lines like "21 Thruster", "Pull-ups x 15" or "400 m run" into movements. Unknown words stay as typed. */
export function parseMoves(text: string): WodMove[] {
  return text.split(/\n|,/).map((l) => l.trim()).filter(Boolean).slice(0, 30).map((l) => {
    const m = /^(\d{1,4})\s*[x×]?\s+(.+)$/i.exec(l) ?? /^(.+?)\s*[x×]\s*(\d{1,4})$/i.exec(l);
    let name = l, reps: number | undefined;
    if (m) {
      if (/^\d/.test(m[1])) { reps = Number(m[1]); name = m[2]; } else { name = m[1]; reps = Number(m[2]); }
    }
    name = name.trim().slice(0, 60);
    const found = moveByName(name) ?? (name.endsWith('s') ? moveByName(name.slice(0, -1)) : undefined);
    return { name: found?.name ?? name, ...(reps ? { reps } : {}) };
  });
}

