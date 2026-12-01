import Storage from 'expo-sqlite/kv-store';

import { emptyMeasures, type Measures } from './measureCore';

export const MEASURE_KEY = 'irritator.measure.v1';

export function loadMeasures(): Measures {
  try {
    const raw = Storage.getItemSync(MEASURE_KEY);
    if (!raw) return emptyMeasures;
    const x = JSON.parse(raw);
    return { entries: x.entries && typeof x.entries === 'object' ? x.entries : {} };
  } catch {
    return emptyMeasures;
  }
}

export function saveMeasures(m: Measures): void {
  try {
    Storage.setItemSync(MEASURE_KEY, JSON.stringify(m));
  } catch {
    // Never crash a screen over storage.
  }
}
