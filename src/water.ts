import notifee, { AlarmType, AndroidImportance, AndroidVisibility, TriggerType } from 'react-native-notify-kit';
import Storage from 'expo-sqlite/kv-store';

import { keepRecent, WATER_KEEP_DAYS } from './retain';
import { goalOf, MAX_IDS, mlText, planReminders, totalOf, Water, waterDefaults, withoutLastDrink } from './waterCore';

export * from './waterCore';

const MIN = 60_000;
const KEY = 'irritator.water.v1';
const CHANNEL = 'irritator-water';

export function loadWater(): Water {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? { ...waterDefaults, ...JSON.parse(raw) } : waterDefaults;
  } catch {
    return waterDefaults;
  }
}

export function saveWater(w: Water) {
  try {
    // Keep a year of drinks.
    Storage.setItemSync(KEY, JSON.stringify({ ...w, drinks: keepRecent(w.drinks, Date.now(), WATER_KEEP_DAYS) }));
  } catch {
    // Never crash a screen or a notification handler over storage.
  }
}

/** Load, change, save. Always starts from what is stored, so the app and the notification handler never overwrite each other. */
export function updateWater(fn: (w: Water) => Water): Water {
  const next = fn(loadWater());
  saveWater(next);
  return next;
}

export function logDrink(ml: number, fromNotification = false, now = Date.now()): Water {
  return updateWater((w) => ({
    ...w,
    drinks: [...w.drinks, { t: now, ml }],
    lastFromNotification: fromNotification ? now : w.lastFromNotification,
  }));
}

export function undoLast(now = Date.now()): Water {
  return updateWater((w) => withoutLastDrink(w, now));
}

/* ---------- notifications ---------- */

const ids = () => Array.from({ length: MAX_IDS }, (_, i) => `water-${i}`);

async function ensureChannel() {
  await notifee.createChannel({
    id: CHANNEL,
    name: 'Water reminders',
    importance: AndroidImportance.DEFAULT,
    visibility: AndroidVisibility.PUBLIC,
  });
}

/** Cancels old water reminders and schedules the next ones from what is stored. Safe to call any time. */
export async function rescheduleWater(): Promise<void> {
  await ensureChannel();
  for (const id of ids()) await notifee.cancelNotification(id);
  const w = loadWater();
  const now = Date.now();
  const plan = planReminders(w, now);
  const total = totalOf(w, now);
  const goal = goalOf(w, now);
  for (let i = 0; i < plan.length; i++) {
    await notifee.createTriggerNotification(
      {
        id: `water-${i}`,
        title: 'Drink water',
        body: `${mlText(total)} of ${mlText(goal)} so far.`,
        android: {
          channelId: CHANNEL,
          pressAction: { id: 'default' },
          actions: [
            { title: `Drank ${mlText(w.sizeMl)}`, pressAction: { id: 'water-drank' } },
            { title: `Half`, pressAction: { id: 'water-half' } },
          ],
        },
      },
      // Without alarmManager the library uses a background job that Android delays or skips. The alarm manager fires on time.
      { type: TriggerType.TIMESTAMP, timestamp: plan[i], alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
    );
  }
}

/** Notification button pressed. Works with the app closed. Returns true if it was a water action. */
export async function handleWaterAction(actionId: string | undefined, notificationId?: string): Promise<boolean> {
  if (actionId !== 'water-drank' && actionId !== 'water-half') return false;
  const w = loadWater();
  logDrink(actionId === 'water-half' ? Math.round(w.sizeMl / 2) : w.sizeMl, true);
  if (notificationId) await notifee.cancelNotification(notificationId);
  await rescheduleWater();
  return true;
}

/** What is really scheduled with Android right now. For the status line in water settings. */
export async function scheduledWater(): Promise<{ count: number; next: number | null }> {
  const all = await notifee.getTriggerNotifications();
  const times = all
    .filter((n) => n.notification.id?.startsWith('water-') && n.trigger.type === TriggerType.TIMESTAMP)
    .map((n) => (n.trigger as { timestamp: number }).timestamp)
    .sort((a, b) => a - b);
  return { count: times.length, next: times[0] ?? null };
}
