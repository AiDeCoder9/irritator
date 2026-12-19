// Writes a simple CrossFit-style workout for the day. Same day, same answer. Pure.
// Guards: a beginner only gets basic movements; under 18 or a heart condition gets nothing advanced and a short cap;
// loads are never prescribed (only "light" or "moderate"); recent movements rest for 2 days.
import type { WodEntry, WodFormat, WodMove } from './sportLogCore';
import { hasKit, MOVES, type Kit, type Movement, type Skill } from './wodCore';

export type GenInput = { date: string; scale: 'beginner' | 'intermediate' | 'rx'; kit: Kit[]; minor?: boolean; heart?: boolean; recent?: WodEntry[] };
export type GenWod = { title: string; format: WodFormat; capMin: number; moves: WodMove[]; note: string; scaleTips: string[] };

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const ALLOWED: Record<GenInput['scale'], Skill[]> = { beginner: ['basic'], intermediate: ['basic', 'inter'], rx: ['basic', 'inter', 'adv'] };
const CAP: Record<GenInput['scale'], [number, number]> = { beginner: [8, 12], intermediate: [10, 16], rx: [12, 20] };

/** The movements this person may get today. */
export function pool(i: GenInput): Movement[] {
  const skills = i.minor || i.heart ? ALLOWED[i.scale].filter((s) => s !== 'adv') : ALLOWED[i.scale];
  const rested = new Set((i.recent ?? []).filter((e) => new Date(`${i.date}T12:00:00`).getTime() - new Date(`${e.date}T12:00:00`).getTime() <= 2 * 86_400_000).flatMap((e) => e.moves.map((m) => m.name)));
  const all = MOVES.filter((m) => skills.includes(m.skill) && hasKit(m, i.kit));
  const fresh = all.filter((m) => !rested.has(m.name));
  return fresh.length >= 6 ? fresh : all;
}

export function generateWod(i: GenInput): GenWod {
  const rnd = mulberry32(hash(`${i.date}|${i.scale}|${i.kit.slice().sort().join(',')}`));
  const p = pool(i);
  const cheap = i.minor || i.heart;
  const [lo, hi] = CAP[i.scale];
  const capMin = Math.max(6, Math.round(lo + rnd() * (hi - lo)) - (cheap ? 3 : 0));
  const fmtRoll = rnd();
  const format: WodFormat = fmtRoll < 0.45 ? 'amrap' : fmtRoll < 0.8 ? 'fortime' : 'emom';

  // Two or three movements, each from a different kit family so one muscle is not hammered.
  const want = format === 'emom' ? 2 : 3;
  const picked: Movement[] = [];
  const used = new Set<string>();
  const shuffled = [...p].sort(() => rnd() - 0.5);
  for (const m of shuffled) {
    const fam = m.kit[0] ?? (m.name.includes('squat') || m.name.includes('Lunge') || m.name.includes('Run') ? 'legs' : 'body');
    if (used.has(fam) && picked.length < want - 1 && shuffled.length > want * 2) continue;
    used.add(fam);
    picked.push(m);
    if (picked.length === want) break;
  }
  const level = i.scale === 'beginner' ? 0 : i.scale === 'intermediate' ? 0.4 : 0.7;
  const moves: WodMove[] = picked.map((m) => {
    const [a, b] = m.reps;
    const span = format === 'fortime' ? 0.9 : 0.6;
    const reps = Math.max(a, Math.round(a + (b - a) * Math.min(1, level * span + rnd() * 0.3)));
    return { name: m.name, reps: cheap ? Math.max(a, Math.round(reps * 0.7)) : reps };
  });
  const rounds = format === 'fortime' ? (i.scale === 'beginner' || cheap ? 3 : 4 + Math.floor(rnd() * 2)) : 0;
  const title = format === 'amrap' ? `AMRAP ${capMin}` : format === 'emom' ? `EMOM ${capMin}` : `${rounds} rounds for time`;
  const note = format === 'amrap' ? 'As many rounds as you can in the time. Smooth beats fast.' : format === 'emom' ? 'Start one movement at the top of each minute, alternating. Rest what is left of the minute.' : `Do ${rounds} rounds. Cap ${capMin} minutes. Stop at the cap.`;
  const scaleTips = picked.filter((m) => m.scale).map((m) => `${m.name}: ${m.scale}`);
  if (picked.some((m) => m.weighted)) scaleTips.push('Pick a weight you could do for twice the reps. Light to moderate.');
  scaleTips.push('Stop if anything hurts sharply or you feel dizzy.');
  return { title, format, capMin, moves, note, scaleTips };
}
