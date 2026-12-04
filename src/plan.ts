import Storage from 'expo-sqlite/kv-store';

import { defaultInput, groupOf, makePlan, noTune, type Plan, type PlanInput, type Tune } from './planCore';
import { ctxFrom, setPlanContextProvider, weekOf } from './planEngine';
import { loadWorkouts } from './workout';

export * from './planCore';
export { weekOf } from './planEngine';

// The plan learns from your logs: how much you trained each muscle, and what has stopped progressing.
setPlanContextProvider(() => ctxFrom(loadWorkouts(), Date.now(), groupOf));

const KEY = 'irritator.plan.v1';

export type Saved = { input: PlanInput; tune: Tune; plan: Plan; madeAt: number; appliedAt: number | null } | null;

export function loadPlan(): Saved {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return null;
    const x = JSON.parse(raw);
    const old = x.input ?? {};
    const input: PlanInput = { ...defaultInput, ...old };
    // Plans saved by the first version had a day count instead of chosen weekdays.
    if (!Array.isArray(old.trainDays)) {
      const n = Math.max(2, Math.min(6, Number(old.days) || 3));
      input.trainDays = ({ 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] } as Record<number, number[]>)[n];
    }
    const tune: Tune = { ...noTune, ...(x.tune ?? {}) };
    // The four-week block starts when the plan was made.
    if (tune.blockStartWeek == null) tune.blockStartWeek = weekOf(x.madeAt ?? Date.now());
    // Rebuild from the answers so a newer exercise list reaches saved plans too.
    return { input, tune, plan: makePlan(input, tune), madeAt: x.madeAt ?? Date.now(), appliedAt: x.appliedAt ?? null };
  } catch {
    return null;
  }
}

export function savePlan(s: Saved): void {
  try {
    if (s) Storage.setItemSync(KEY, JSON.stringify({ input: s.input, tune: s.tune, madeAt: s.madeAt, appliedAt: s.appliedAt }));
    else Storage.removeItemSync(KEY);
  } catch {
    // Never crash a screen over storage.
  }
}
