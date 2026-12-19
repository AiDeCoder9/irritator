// Bodybuilding mode: how hard each week of the four-week block is, and a small set ramp inside the block.
// Pure. The plan engine calls rampLines; the plan screen shows weekInfo.
import type { Line, Group } from './planCore';
import { bumpSets } from './planEngine';

export type BbWeek = { label: string; hint: string; rir: number | null };

/** Week 1 to 3 build, week 4 is the easy week. Reps in reserve fall as the block goes on. */
export function weekInfo(week: number, deload: boolean): BbWeek {
  if (deload) return { label: 'Easy week', hint: 'Lighter and fewer sets. Leave plenty in the tank.', rir: null };
  if (week <= 1) return { label: '3 reps left', hint: 'Stop each set about 3 reps before you could not do another.', rir: 3 };
  if (week === 2) return { label: '2 reps left', hint: 'Stop about 2 reps short. One more set on your first lifts.', rir: 2 };
  if (week === 3) return { label: '1 rep left', hint: 'Stop about 1 rep short. The last set of a single-joint move can go to failure.', rir: 1 };
  return { label: 'Easy week', hint: 'Lighter and fewer sets. Leave plenty in the tank.', rir: null };
}

const SKIP: Group[] = ['abs', 'obliques', 'lowerBack', 'forearms'];
const timed = (dose: string) => /second|minute|min\b/i.test(dose);

/**
 * Adds sets as the block goes on: week 2 gets one more set on the first exercise of each muscle,
 * week 3 on the first two. Week 1, the easy week and holds, abs and stretches stay as they are.
 * Never past five sets (bumpSets caps it).
 */
export function rampLines(lines: Line[], groupOf: (name: string) => Group | undefined, week: number): Line[] {
  const upto = week === 2 ? 1 : week === 3 ? 2 : 0;
  if (!upto) return lines;
  const seen: Partial<Record<Group, number>> = {};
  return lines.map((l) => {
    const g = groupOf(l.name);
    if (!g || SKIP.includes(g) || timed(l.dose) || !/^\d+ ×/.test(l.dose)) return l;
    const n = (seen[g] = (seen[g] ?? 0) + 1);
    return n <= upto ? { ...l, dose: bumpSets(l.dose, 1) } : l;
  });
}
