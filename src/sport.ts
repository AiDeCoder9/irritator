// The saved Sport profile. The rules are in sportCore.ts; this file only reads and writes the phone's storage.
import Storage from 'expo-sqlite/kv-store';

import { resolveMethod, setStrengthProvider } from './plCore';
import { emptyStore, normalizeStore, type SportStore } from './sportCore';

const KEY = 'irritator.sport.v1';

export function loadSport(): SportStore {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? normalizeStore(JSON.parse(raw)) : emptyStore();
  } catch {
    return emptyStore();
  }
}

export function saveSport(s: SportStore) {
  try {
    Storage.setItemSync(KEY, JSON.stringify(s));
  } catch {
    // Never crash a screen over storage.
  }
}

// Powerlifting mode: tell the workout core how to suggest weights for the main lifts.
setStrengthProvider(() => {
  const p = loadSport().profile;
  if (!p || p.sport !== 'powerlifting' || p.trackOnly) return null;
  let minor = false;
  try {
    const raw = Storage.getItemSync('irritator.plan.v1');
    minor = !!(raw && JSON.parse(raw)?.input?.minor);
  } catch {
    // No plan saved yet: not a minor as far as we know.
  }
  return { method: resolveMethod(p.pl?.method ?? 'recommended', p.level), level: p.level, minor };
});
