// The saved log of runs, WODs and combat sessions. The rules are in sportLogCore.ts; this reads and writes storage.
import Storage from 'expo-sqlite/kv-store';

import { addEntry, emptyLog, normalizeLog, removeEntry, type SportEntry, type SportLog } from './sportLogCore';

const KEY = 'irritator.sportlog.v1';

export function loadSportLog(): SportLog {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? normalizeLog(JSON.parse(raw)) : emptyLog();
  } catch {
    return emptyLog();
  }
}
function save(l: SportLog) {
  try {
    Storage.setItemSync(KEY, JSON.stringify(l));
  } catch {
    // Never crash a screen over storage.
  }
}
export function logEntry(e: SportEntry): SportLog {
  const next = addEntry(loadSportLog(), e);
  save(next);
  return next;
}
export function deleteEntry(id: string): SportLog {
  const next = removeEntry(loadSportLog(), id);
  save(next);
  return next;
}
