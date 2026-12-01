// Finding an exercise from our own list before anyone types a new one. Pure, so it can be tested alone.
import { libraryGroups, type LibGroup } from './planCore';

export const GROUP_LABEL: Record<LibGroup, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', rearDelts: 'Rear shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', abs: 'Abs', obliques: 'Obliques', lowerBack: 'Lower back', traps: 'Traps',
};

export type Pick = { name: string; group: string };

/**
 * Matches the text against exercise names and muscle names. Every word must match. Names you added before
 * are included too. Anything in `skip` (already in today's workout) is left out. Names that start with the text come first.
 */
export function findExercises(q: string, mine: string[], skip: string[], limit = 8): Pick[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const have = new Set(skip.map((x) => x.toLowerCase()));
  const all: Pick[] = libraryGroups().map(([name, g]) => ({ name, group: GROUP_LABEL[g] }));
  const known = new Set(all.map((x) => x.name.toLowerCase()));
  for (const n of mine) if (!known.has(n.toLowerCase())) all.push({ name: n, group: 'Added by you' });
  const hit = all.filter((x) => !have.has(x.name.toLowerCase()) && words.every((w) => x.name.toLowerCase().includes(w) || x.group.toLowerCase().includes(w)));
  const first = words[0];
  hit.sort((a, b) => Number(b.name.toLowerCase().startsWith(first)) - Number(a.name.toLowerCase().startsWith(first)) || a.name.localeCompare(b.name));
  return hit.slice(0, limit);
}

/** True when the exact name is already in our list or among yours, so there is nothing new to add. */
export const isKnown = (q: string, mine: string[]) => {
  const n = q.trim().toLowerCase();
  return libraryGroups().some(([name]) => name.toLowerCase() === n) || mine.some((x) => x.toLowerCase() === n);
};
