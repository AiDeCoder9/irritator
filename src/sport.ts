// The saved Sport profile. The rules are in sportCore.ts; this file only reads and writes the phone's storage.
import Storage from 'expo-sqlite/kv-store';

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
