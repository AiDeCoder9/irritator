import Storage from 'expo-sqlite/kv-store';
import notifee, { AlarmType, AndroidImportance, AndroidVisibility, TriggerType } from 'react-native-notify-kit';

import { fastEvents, Food, foodDefaults, Hit, mealReminderEvents, parseUsda } from './foodCore';
import { normalizePrefs } from './dietCore';
import { safetyOf } from './goalCore';
import { timeText } from './phase';
import { FOOD_KEEP_DAYS, keepRecent } from './retain';

export * from './foodCore';

const KEY = 'irritator.food.v1';
const CHANNEL = 'irritator-fasting';

export function loadFood(): Food {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return foodDefaults;
    const saved = JSON.parse(raw);
    return { ...foodDefaults, ...saved, fast: { ...foodDefaults.fast, ...saved.fast }, targets: { ...foodDefaults.targets, ...saved.targets }, remind: { ...foodDefaults.remind, ...saved.remind }, prefs: normalizePrefs(saved.prefs) };
  } catch {
    return foodDefaults;
  }
}

export function saveFood(f: Food) {
  try {
    // Keep a year of meals.
    Storage.setItemSync(KEY, JSON.stringify({ ...f, meals: keepRecent(f.meals, Date.now(), FOOD_KEEP_DAYS) }));
  } catch {
    // Never crash a screen over storage.
  }
}

export function updateFood(fn: (f: Food) => Food): Food {
  const next = fn(loadFood());
  saveFood(next);
  return next;
}

/* ---------- fasting reminders ---------- */

const IDS = Array.from({ length: 8 }, (_, i) => `fast-${i}`);

/** Cancels the old fasting notifications and schedules the next few from what is saved. Safe to call any time. */
export async function rescheduleFast(): Promise<void> {
  for (const id of IDS) await notifee.cancelNotification(id);
  const { fast } = loadFood();
  if (!fast.enabled || !fast.notify) return;
  await notifee.createChannel({ id: CHANNEL, name: 'Fasting window', importance: AndroidImportance.DEFAULT, visibility: AndroidVisibility.PUBLIC });
  const events = fastEvents(fast, Date.now(), 3).slice(0, IDS.length);
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    await notifee.createTriggerNotification(
      {
        id: IDS[i],
        title: e.opens ? 'Eating window is open' : 'Eating window closed',
        body: e.opens ? `You can eat until ${timeText(e.ts + fast.eatHours * 3_600_000)}.` : 'Your fast starts now. Water and tea are fine.',
        android: { channelId: CHANNEL, pressAction: { id: 'default' } },
      },
      { type: TriggerType.TIMESTAMP, timestamp: e.ts, alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
    );
  }
}

/* ---------- meal reminders ---------- */

const MEAL_CHANNEL = 'irritator-meals';
const MEAL_IDS = Array.from({ length: 32 }, (_, i) => `meal-${i}`);

/** Cancels the old meal reminders and schedules the next three days. Safe to call any time, and after every logged meal. */
export async function rescheduleMeals(): Promise<void> {
  for (const id of MEAL_IDS) await notifee.cancelNotification(id);
  const f = loadFood();
  if (safetyOf(f.targets.health).hideFood) return;
  const events = mealReminderEvents(f.remind, f.meals, Date.now()).slice(0, MEAL_IDS.length);
  if (!events.length) return;
  await notifee.createChannel({ id: MEAL_CHANNEL, name: 'Meal reminders', importance: AndroidImportance.DEFAULT, visibility: AndroidVisibility.PUBLIC });
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    await notifee.createTriggerNotification(
      {
        id: MEAL_IDS[i],
        title: e.late ? 'Did you eat?' : 'Time to eat',
        body: e.late ? 'Log it so your day adds up. One tap from your past meals.' : 'Log it when you are done. One tap from your past meals.',
        data: { route: 'addMeal' },
        android: { channelId: MEAL_CHANNEL, pressAction: { id: 'default' } },
      },
      { type: TriggerType.TIMESTAMP, timestamp: e.ts, alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
    );
  }
}

/* ---------- USDA FoodData Central search ---------- */

const USDA = 'https://api.nal.usda.gov/fdc/v1/foods/search';

/** Searches plain and cooked foods (not store brands). Without your own free key the shared DEMO_KEY allows about 50 searches a day. */
export async function searchFoods(query: string, key: string): Promise<Hit[]> {
  // The key goes in a header, not the address, so it does not end up in logs or history.
  const url = `${USDA}?query=${encodeURIComponent(query)}&dataType=${encodeURIComponent('Foundation,SR Legacy,Survey (FNDDS)')}&pageSize=15`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10_000);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { 'X-Api-Key': key.trim() || 'DEMO_KEY' } });
    if (res.status === 429) throw new Error(key.trim() ? 'Too many searches. Try again in an hour.' : 'Search limit reached for today. Add your own free key below for more.');
    if (res.status === 403) throw new Error('The USDA key was refused. Check it, or clear it to use the shared one.');
    if (!res.ok) throw new Error(`The food search failed (${res.status}). Try again, or type the meal.`);
    return parseUsda(await res.json());
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') throw new Error('The search took too long. Check your internet, or type the meal.');
    if (e instanceof TypeError) throw new Error('No internet. Type the meal instead.');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
