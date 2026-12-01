// Achievements: ladders of milestones worked out from data the app already keeps. Pure, so it can be tested alone.
import type { DayEntry } from './progressCore';
import type { Workouts } from './workoutCore';

export type Ladder = {
  id: string;
  title: string;
  unit: string;
  have: number;
  steps: number[];
  /** Steps reached so far. */
  earned: number[];
  /** The next step, or null when the ladder is complete. */
  next: number | null;
};

const ladder = (id: string, title: string, unit: string, have: number, steps: number[]): Ladder => ({
  id,
  title,
  unit,
  have,
  steps,
  earned: steps.filter((x) => have >= x),
  next: steps.find((x) => have < x) ?? null,
});

export function achievementsOf(input: { history: DayEntry[]; streak: number; bestStreak: number; workouts: Workouts }): { ladders: Ladder[]; earned: number; total: number } {
  const went = input.history.filter((e) => e.result === 'done').length;
  const runs = input.history.filter((e) => e.result === 'done' && e.kind === 'run').length;
  const logged = Object.values(input.workouts.sessions).filter((s) => s.finishedAt != null).length;
  const records = Object.keys(input.workouts.prs).length;
  const ladders = [
    ladder('went', 'Days you went', 'days', went, [1, 10, 30, 60, 100]),
    ladder('streak', 'Days in a row', 'days', Math.max(input.bestStreak, input.streak), [3, 7, 14, 30, 60]),
    ladder('workouts', 'Workouts logged', 'workouts', logged, [1, 10, 25, 50, 100]),
    ladder('records', 'Exercises with a record', 'exercises', records, [1, 5, 10, 20, 40]),
    ladder('runs', 'Runs', 'runs', runs, [1, 5, 10, 25]),
  ];
  return { ladders, earned: ladders.reduce((a, l) => a + l.earned.length, 0), total: ladders.reduce((a, l) => a + l.steps.length, 0) };
}

const LADDERS: Record<string, { title: string; unit: string }> = {
  went: { title: 'Days you went', unit: 'days' },
  streak: { title: 'Days in a row', unit: 'days' },
  workouts: { title: 'Workouts logged', unit: 'workouts' },
  records: { title: 'Exercises with a record', unit: 'exercises' },
  runs: { title: 'Runs', unit: 'runs' },
};

/** Every step reached, as "ladder:step". Saved so each one is announced once. */
export const earnedIds = (a: { ladders: Ladder[] }): string[] => a.ladders.flatMap((l) => l.earned.map((x) => `${l.id}:${x}`));

/** Words for one earned step. */
export function badgeLabel(id: string): { big: string; small: string } {
  const [k, n] = id.split(':');
  const l = LADDERS[k];
  return l ? { big: `${n} ${Number(n) === 1 ? l.unit.replace(/s$/, '') : l.unit}`, small: l.title } : { big: id, small: '' };
}
