// Saves made outside the open app's screens, by the background geofence task, are announced here.
// The open app keeps its own copy of saved data. Without this it would write that old copy back
// on its next change and erase what the background task saved, such as an automatic gym check-in.
// Pure, so it can be tested.

type Listener = (value: unknown) => void;
const listeners = new Map<string, Set<Listener>>();

/** Hear about saves to one key made outside the open app. Returns a function that stops listening. */
export function onOutsideSave<T>(key: string, fn: (value: T) => void): () => void {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(fn as Listener);
  return () => {
    set.delete(fn as Listener);
  };
}

/** Call right after saving from outside the open app, so the app takes the saved value as its own. */
export function announceOutsideSave<T>(key: string, value: T): void {
  for (const fn of listeners.get(key) ?? []) fn(value);
}

export const STATE_KEY = 'state';
export const WORKOUTS_KEY = 'workouts';
