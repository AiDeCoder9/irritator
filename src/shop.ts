// Saved shopping lists, one plan per month. The rules are in shopCore.ts; this file only reads and writes the phone's storage.
import Storage from 'expo-sqlite/kv-store';

import { emptyStore, normalizeStore, savePlan, type MonthPlan, type ShopStore } from './shopCore';

const KEY = 'irritator.shop.v1';

export function loadShop(): ShopStore {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? normalizeStore(JSON.parse(raw)) : emptyStore();
  } catch {
    return emptyStore();
  }
}

export function saveShop(s: ShopStore) {
  try {
    Storage.setItemSync(KEY, JSON.stringify(s));
  } catch {
    // Never crash a screen over storage.
  }
}

/** Saves one month's plan and returns the new store. */
export function updatePlan(plan: MonthPlan): ShopStore {
  const next = savePlan(loadShop(), plan);
  saveShop(next);
  return next;
}
