import Storage from 'expo-sqlite/kv-store';

import { makeBackup, type Parts } from './backupCore';

export * from './backupCore';

const KEYS = { state: 'irritator.state.v1', water: 'irritator.water.v1', food: 'irritator.food.v1', starter: 'irritator.starter.v1', plan: 'irritator.plan.v1', workouts: 'irritator.workouts.v1', measure: 'irritator.measure.v1', challenges: 'irritator.challenges.v1', bodyprefs: 'irritator.bodyprefs.v1', shop: 'irritator.shop.v1', sport: 'irritator.sport.v1', sportlog: 'irritator.sportlog.v1' } as const;

const read = (key: string): Record<string, unknown> | null => {
  try {
    const raw = Storage.getItemSync(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/** The backup text for what is saved on this phone right now. */
export function backupText(now = Date.now()): string {
  return makeBackup({ state: read(KEYS.state) ?? {}, water: read(KEYS.water) ?? {}, food: read(KEYS.food) ?? {}, starter: read(KEYS.starter), plan: read(KEYS.plan), workouts: read(KEYS.workouts), measure: read(KEYS.measure), challenges: read(KEYS.challenges), bodyprefs: read(KEYS.bodyprefs), shop: read(KEYS.shop), sport: read(KEYS.sport), sportlog: read(KEYS.sportlog) }, now);
}

/** Replaces what is saved with the backup. The food key stays as it was on this phone. The app must reload after. */
export function applyBackup(p: Parts): void {
  const keepKey = read(KEYS.food)?.fdcKey;
  Storage.setItemSync(KEYS.state, JSON.stringify(p.state));
  Storage.setItemSync(KEYS.water, JSON.stringify(p.water));
  Storage.setItemSync(KEYS.food, JSON.stringify(typeof keepKey === 'string' ? { ...p.food, fdcKey: keepKey } : p.food));
  if (p.starter) Storage.setItemSync(KEYS.starter, JSON.stringify(p.starter));
  if (p.plan) Storage.setItemSync(KEYS.plan, JSON.stringify(p.plan));
  if (p.workouts) Storage.setItemSync(KEYS.workouts, JSON.stringify(p.workouts));
  if (p.measure) Storage.setItemSync(KEYS.measure, JSON.stringify(p.measure));
  if (p.challenges) Storage.setItemSync(KEYS.challenges, JSON.stringify(p.challenges));
  if (p.bodyprefs) Storage.setItemSync(KEYS.bodyprefs, JSON.stringify(p.bodyprefs));
  if (p.shop) Storage.setItemSync(KEYS.shop, JSON.stringify(p.shop));
  if (p.sport) Storage.setItemSync(KEYS.sport, JSON.stringify(p.sport));
  if (p.sportlog) Storage.setItemSync(KEYS.sportlog, JSON.stringify(p.sportlog));
}
