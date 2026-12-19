// Names stay the ids for history ("Squat (Barbell)", "Back squat"), but several names mean the same main lift.
// This maps a logged exercise name to the lift it counts as, for maxes, e1RM and the records card.
import type { LiftId } from './sportCore';

const norm = (n: string) => n.toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();

// Romanian, front, split, close-grip and other variants are not the main lift, so each pattern is anchored.
const IDS: { id: LiftId; re: RegExp }[] = [
  { id: 'squat', re: /^(barbell |back |high-bar |low-bar )?squat$/ },
  { id: 'bench', re: /^(barbell |flat )?bench press$/ },
  { id: 'deadlift', re: /^(barbell |conventional )?deadlift$/ },
  { id: 'press', re: /^(overhead|barbell overhead|standing|military|barbell shoulder) press$/ },
  { id: 'frontSquat', re: /^front squat$/ },
  { id: 'clean', re: /^(power |squat |hang power )?clean$/ },
  { id: 'snatch', re: /^(power |squat |hang power )?snatch$/ },
  { id: 'jerk', re: /^(push |split )?jerk$/ },
];

export function liftIdOf(name: string): LiftId | null {
  const n = norm(name);
  return IDS.find((x) => x.re.test(n))?.id ?? null;
}

export const LIFT_LABEL: Record<LiftId, string> = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift', press: 'Overhead press', clean: 'Clean', snatch: 'Snatch', jerk: 'Jerk', frontSquat: 'Front squat' };
