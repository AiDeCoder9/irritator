import Storage from 'expo-sqlite/kv-store';
import { useState } from 'react';

import { parsePrefs, prefsDefault, type Prefs } from './bodyExtraCore';

export const PREFS_KEY = 'irritator.bodyprefs.v1';

export function loadPrefs(): Prefs {
  try {
    const raw = Storage.getItemSync(PREFS_KEY);
    return raw ? parsePrefs(JSON.parse(raw)) : prefsDefault;
  } catch {
    return prefsDefault;
  }
}

export function useBodyPrefs() {
  const [p, setP] = useState<Prefs>(() => loadPrefs());
  const change = (fn: (x: Prefs) => Prefs) => {
    setP((cur) => {
      const next = fn(cur);
      try {
        Storage.setItemSync(PREFS_KEY, JSON.stringify(next));
      } catch {
        // Never crash a screen over storage.
      }
      return next;
    });
  };
  return { p, change };
}
export type PrefsApi = ReturnType<typeof useBodyPrefs>;
