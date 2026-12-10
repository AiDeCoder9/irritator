// Weekly hard sets per muscle: how many a plan gives, and how many it should give.
// Pure. Research and numbers: claude/irritator-exercise-sets-research.md
import type { Group, Plan, Style } from './planCore';

/** Looks up a library exercise's muscle. Passed in so this file never imports planCore at run time. */
export type GroupOf = (name: string) => Group | undefined;

/** Direct sets count fully. Indirect work counts a fraction (bench press gives triceps about half a set). */
export const INDIRECT: Partial<Record<Group, Partial<Record<Group, number>>>> = {
  chest: { triceps: 0.5, shoulders: 0.25 },
  shoulders: { triceps: 0.25 },
  back: { biceps: 0.5, rearDelts: 0.25 },
  quads: { glutes: 0.5 },
  hamstrings: { glutes: 0.25 },
};

const SMALL: Group[] = ['abs', 'obliques', 'calves', 'forearms', 'traps', 'rearDelts', 'lowerBack'];
export const isSmall = (g: Group) => SMALL.includes(g);

const SETS = /^(\d+)\s*[×x]/;
const setsOf = (dose: string) => Number(dose.match(SETS)?.[1] ?? 0);

export type Weekly = Partial<Record<Group, { direct: number; total: number }>>;

/** Sets per muscle over one plan week. Runs, stretches and unknown names are skipped. */
export function weeklySets(plan: Pick<Plan, 'days'>, groupOf: GroupOf): Weekly {
  const out: Weekly = {};
  const add = (g: Group, d: number, t: number) => {
    const c = (out[g] ??= { direct: 0, total: 0 });
    c.direct += d;
    c.total += t;
  };
  for (const day of plan.days) {
    if (day.kind !== 'gym') continue;
    for (const l of day.lines) {
      const g = groupOf(l.name);
      const n = setsOf(l.dose);
      if (!g || !n) continue;
      add(g, n, n);
      for (const [h, f] of Object.entries(INDIRECT[g] ?? {})) add(h as Group, 0, n * (f as number));
    }
  }
  return out;
}

export type Range = { floor: number; goal: number; ceil: number };

/**
 * Weekly direct sets a muscle should get.
 * Size: 10 to 14, or 16 to 20 with Push harder (never above 20). Small muscles about 6 to 12.
 * Strength: few heavy sets. Fitness: 6 to 10, Push harder does not change it.
 */
export function targetFor(g: Group, style: Style, push: boolean): Range {
  const small = isSmall(g);
  if (style === 'strength') return push ? { floor: 8, goal: 10, ceil: 12 } : { floor: 4, goal: 6, ceil: 10 };
  if (style === 'fitness') return { floor: 4, goal: 6, ceil: 10 };
  if (small) return push ? { floor: 8, goal: 10, ceil: 12 } : { floor: 4, goal: 6, ceil: 10 };
  return push ? { floor: 16, goal: 18, ceil: 20 } : { floor: 10, goal: 12, ceil: 14 };
}

export type Verdict = 'low' | 'ok' | 'high';
/** Which muscles are under or over their range. Muscles the plan does not train are 'low' only if asked for. */
export function checkBudget(plan: Pick<Plan, 'days'>, style: Style, push: boolean, groups: Group[], groupOf: GroupOf): Partial<Record<Group, { sets: number; verdict: Verdict; range: Range }>> {
  const w = weeklySets(plan, groupOf);
  const out: Partial<Record<Group, { sets: number; verdict: Verdict; range: Range }>> = {};
  for (const g of groups) {
    const sets = w[g]?.direct ?? 0;
    const range = targetFor(g, style, push);
    out[g] = { sets, range, verdict: sets < range.floor ? 'low' : sets > range.ceil ? 'high' : 'ok' };
  }
  return out;
}
