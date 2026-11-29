import Storage from 'expo-sqlite/kv-store';

import { defaultInput, makePlan, type Plan, type PlanInput } from './planCore';

export * from './planCore';

const KEY = 'irritator.plan.v1';

export type Saved = { input: PlanInput; plan: Plan; madeAt: number; appliedAt: number | null } | null;

export function loadPlan(): Saved {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return null;
    const x = JSON.parse(raw);
    const input: PlanInput = { ...defaultInput, ...x.input };
    // Rebuild from the answers so a newer exercise list reaches saved plans too.
    return { input, plan: makePlan(input), madeAt: x.madeAt ?? Date.now(), appliedAt: x.appliedAt ?? null };
  } catch {
    return null;
  }
}

export function savePlan(s: Saved): void {
  try {
    if (s) Storage.setItemSync(KEY, JSON.stringify({ input: s.input, madeAt: s.madeAt, appliedAt: s.appliedAt }));
    else Storage.removeItemSync(KEY);
  } catch {
    // Never crash a screen over storage.
  }
}
