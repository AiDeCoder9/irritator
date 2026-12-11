// The lift records wall: every record grouped by muscle, newest first. Pure.
import { groupOf } from './planCore';
import type { PR } from './workoutCore';

export type PRItem = { name: string; kg: number; reps: number; date: string; fresh: boolean; est1rm: number | null };
export type PRGroup = { key: string; label: string; items: PRItem[] };

const LABEL: Record<string, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', rearDelts: 'Rear shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', abs: 'Abs', obliques: 'Obliques', lowerBack: 'Lower back', traps: 'Traps', other: 'Other lifts',
};
const ORDER = Object.keys(LABEL);
const DAY = 86_400_000;
export const FRESH_DAYS = 14;

/** Estimated one-rep max (Epley). Only for weighted sets of up to 12 reps, since the formula drifts after that. */
export const est1rm = (kg: number, reps: number): number | null => (kg > 0 && reps >= 1 && reps <= 12 ? Math.round(kg * (1 + reps / 30) * 2) / 2 : null);

export function prWall(prs: Record<string, PR>, now: number): { groups: PRGroup[]; total: number; fresh: number } {
  const byGroup = new Map<string, PRItem[]>();
  let fresh = 0;
  for (const [name, p] of Object.entries(prs)) {
    if (!(p.reps > 0)) continue;
    const at = new Date(`${p.date}T12:00:00`).getTime();
    const isFresh = Number.isFinite(at) && now - at <= FRESH_DAYS * DAY && now >= at - DAY;
    if (isFresh) fresh++;
    const key = groupOf(name) ?? 'other';
    const list = byGroup.get(key) ?? [];
    list.push({ name, kg: p.kg, reps: p.reps, date: p.date, fresh: isFresh, est1rm: est1rm(p.kg, p.reps) });
    byGroup.set(key, list);
  }
  const groups = ORDER.filter((k) => byGroup.has(k)).map((k) => ({ key: k, label: LABEL[k], items: byGroup.get(k)!.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.name.localeCompare(b.name))) }));
  return { groups, total: Object.keys(prs).length, fresh };
}
