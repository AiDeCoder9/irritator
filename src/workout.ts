import Storage from 'expo-sqlite/kv-store';

import { emptyWorkouts, type Workouts } from './workoutCore';

export * from './workoutCore';

const KEY = 'irritator.workouts.v1';

export function loadWorkouts(): Workouts {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return emptyWorkouts;
    const x = JSON.parse(raw);
    return { sessions: x.sessions ?? {}, prs: x.prs ?? {}, visit: x.visit ?? null, rest: x.rest ?? {} };
  } catch {
    return emptyWorkouts;
  }
}

export function saveWorkouts(w: Workouts): void {
  try {
    Storage.setItemSync(KEY, JSON.stringify(w));
  } catch {
    // Never crash a screen over storage.
  }
}
