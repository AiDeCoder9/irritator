// Finding an exercise from our own list before anyone types a new one. Pure, so it can be tested alone.
import { libraryGroups, libraryInfo, type Avoid, type Equipment, type LibGroup } from './planCore';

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

/** Other exercises for the same muscle that fit your equipment and joints, not already in the workout. */
export function alternativesFor(name: string, equipment: Equipment, avoid: Avoid[], skip: string[], limit = 6): Pick[] {
  const all = libraryInfo();
  const me = all.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!me) return [];
  const have = new Set(skip.map((x) => x.toLowerCase()));
  return all
    .filter((x) => x.group === me.group && x.hold === me.hold && x.eq.includes(equipment) && !x.avoid.some((a) => avoid.includes(a)) && !have.has(x.name.toLowerCase()))
    .slice(0, limit)
    .map((x) => ({ name: x.name, group: GROUP_LABEL[x.group] }));
}

/** Share of the workout's sets for each muscle, in whole percent, biggest first. Adds up to 100. */
export function muscleShare(items: { name: string; sets: number }[]): { label: string; pct: number }[] {
  const group = new Map(libraryGroups().map(([n, g]) => [n.toLowerCase(), g]));
  const tally = new Map<string, number>();
  for (const it of items) {
    const g = group.get(it.name.toLowerCase());
    if (g && it.sets > 0) tally.set(GROUP_LABEL[g], (tally.get(GROUP_LABEL[g]) ?? 0) + it.sets);
  }
  const total = [...tally.values()].reduce((a, b) => a + b, 0);
  if (!total) return [];
  const rows = [...tally].map(([label, n]) => ({ label, raw: (n / total) * 100 })).sort((a, b) => b.raw - a.raw);
  const out = rows.map((r) => ({ label: r.label, pct: Math.floor(r.raw) }));
  let left = 100 - out.reduce((a, b) => a + b.pct, 0);
  for (let i = 0; left > 0; i = (i + 1) % out.length, left--) out[i].pct++;
  return out.filter((r) => r.pct > 0);
}

const SMALL: LibGroup[] = ['biceps', 'triceps', 'forearms', 'calves', 'abs', 'obliques', 'rearDelts'];
const HEAVY = /squat|deadlift|bench press|hip thrust|overhead press|barbell row|pull-?up|lunge/i;

/** Seconds of rest after a set when you have not chosen one: small muscles 60, big lifts 120, the rest 90. */
export function defaultRest(name: string): number {
  const g = new Map(libraryGroups().map(([n, x]) => [n.toLowerCase(), x])).get(name.toLowerCase());
  if (g && SMALL.includes(g)) return 60;
  return HEAVY.test(name) ? 120 : 90;
}

export type Alt = { name: string; group: string; ok: boolean; /** Why it fits, or why it is greyed out. */ why: string };
const AVOID_TEXT: Record<Avoid, string> = { knees: 'knees', back: 'back', shoulders: 'shoulder', wrists: 'wrists' };

/**
 * Same muscle, same kind (hold or not), not already in the workout. `ok` is false for the ones your equipment
 * or joint settings rule out, with the reason, so they can be shown greyed instead of hidden.
 */
export function alternativesFlagged(name: string, equipment: Equipment, avoid: Avoid[], skip: string[], limit = 8): Alt[] {
  const all = libraryInfo();
  const me = all.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!me) return [];
  const have = new Set(skip.map((x) => x.toLowerCase()));
  const rows = all.filter((x) => x.group === me.group && x.hold === me.hold && !have.has(x.name.toLowerCase())).map((x): Alt => {
    const hit = x.avoid.find((a) => avoid.includes(a));
    if (hit) return { name: x.name, group: GROUP_LABEL[x.group], ok: false, why: `Avoids: ${AVOID_TEXT[hit]}` };
    if (!x.eq.includes(equipment)) return { name: x.name, group: GROUP_LABEL[x.group], ok: false, why: equipment === 'none' ? 'Needs equipment' : 'Needs a gym' };
    return { name: x.name, group: GROUP_LABEL[x.group], ok: true, why: '' };
  });
  return [...rows.filter((r) => r.ok), ...rows.filter((r) => !r.ok)].slice(0, limit);
}
