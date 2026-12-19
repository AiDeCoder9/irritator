// Combat sports: weekly mat time, rounds, hard sparring, belts and the head-symptom guard. Pure.
import type { CombatEntry, SportEntry } from './sportLogCore';
import { weekStart } from './loadCore';

export const combats = (es: SportEntry[]) => es.filter((e): e is CombatEntry => e.t === 'combat');
export const TYPE_LABEL: Record<CombatEntry['type'], string> = { class: 'Class', drill: 'Drilling', pads: 'Pads', bag: 'Bag work', spar: 'Sparring', roll: 'Rolling', conditioning: 'Conditioning' };
export const SPAR_TYPES: CombatEntry['type'][] = ['spar', 'roll'];
export const askHeadQuestion = (e: Pick<CombatEntry, 'type' | 'hard'>) => SPAR_TYPES.includes(e.type) || e.hard === true;

const DAY = 86_400_000;
const dateOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Hours on the mat, rounds and hard rounds per week for the last `weeks` weeks, oldest first. */
export function weeklyMat(es: CombatEntry[], today: string, weeks = 8): { week: string; hours: number; rounds: number; hardRounds: number; sessions: number }[] {
  const end = new Date(`${weekStart(today)}T12:00:00`).getTime();
  const out = Array.from({ length: weeks }, (_, k) => ({ week: dateOf(end - (weeks - 1 - k) * 7 * DAY), hours: 0, rounds: 0, hardRounds: 0, sessions: 0 }));
  const idx = new Map(out.map((w, k) => [w.week, k]));
  for (const e of es) {
    const k = idx.get(weekStart(e.date));
    if (k == null) continue;
    out[k].hours += e.minutes / 60;
    out[k].rounds += e.rounds ?? 0;
    if (e.hard) out[k].hardRounds += e.rounds ?? 0;
    out[k].sessions += 1;
  }
  return out.map((w) => ({ ...w, hours: Math.round(w.hours * 10) / 10 }));
}

/** Weekdays (0 Monday to 6 Sunday) where a hard session is likely: class days when sparring is hard. */
export function hardDays(classDays: number[], sparring: 'none' | 'light' | 'hard'): number[] {
  return sparring === 'hard' ? classDays : [];
}

/** Days of the week (0 Monday to 6 Sunday) that suit lifting: not a hard day and not the day after one when the gap allows. */
export function liftDays(classDays: number[], sparring: 'none' | 'light' | 'hard'): number[] {
  const hard = new Set(hardDays(classDays, sparring));
  const all = [0, 1, 2, 3, 4, 5, 6].filter((d) => !hard.has(d));
  const best = all.filter((d) => !hard.has((d + 6) % 7));
  return best.length >= 2 ? best : all;
}

/** What to tell the person once a head symptom is flagged. */
export const HEAD_NOTICE = 'You reported a headache, dizziness, blurry vision or feeling off after training. Stop sparring and anything that hits the head. See a doctor, especially if it lasts or gets worse. Light work is fine meanwhile.';
export const HEAD_QUESTION = 'Any headache, dizziness, blurry vision or feeling "off"?';

export const WEEKDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
