import notifee, { AlarmType, AndroidImportance, AndroidVisibility, TriggerType } from 'react-native-notify-kit';

const CHANNEL = 'irritator-hold-timer';
const ID = 'hold-timer';

async function channel() {
  // The default sound plays when the time is up, even if the phone is locked or another app is open.
  await notifee.createChannel({ id: CHANNEL, name: 'Exercise timer', importance: AndroidImportance.HIGH, visibility: AndroidVisibility.PUBLIC, sound: 'default', vibration: true });
}

export async function scheduleTimer(at: number, exercise: string, set: number, rest = false, next?: string): Promise<void> {
  try {
    await channel();
    await notifee.createTriggerNotification(
      { id: ID, title: rest ? 'Rest is over' : 'Time is up', body: rest ? (next ? `Next: ${next}.` : `Back to ${exercise}. Set ${set} is next.`) : `${exercise}, set ${set} done. Rest, then the next one.`, data: { route: 'workout' }, android: { channelId: CHANNEL, sound: 'default', pressAction: { id: 'default' } } },
      { type: TriggerType.TIMESTAMP, timestamp: at, alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
    );
  } catch {
    // No notification permission: the in-app buzz still happens.
  }
}

export async function cancelTimer(): Promise<void> {
  try {
    await notifee.cancelNotification(ID);
  } catch {
    // Nothing to cancel.
  }
}

/* ---------- round timer: one notification per bell, so a locked phone still rings ---------- */

const BELL_PREFIX = 'round-bell-';
const MAX_BELLS = 40;

export async function scheduleBells(bells: { at: number; title: string; body: string }[]): Promise<void> {
  try {
    await channel();
    const now = Date.now();
    await Promise.all(
      bells.filter((b) => b.at > now + 500).slice(0, MAX_BELLS).map((b, k) =>
        notifee.createTriggerNotification(
          { id: `${BELL_PREFIX}${k}`, title: b.title, body: b.body, data: { route: 'roundTimer' }, android: { channelId: CHANNEL, sound: 'default', pressAction: { id: 'default' } } },
          { type: TriggerType.TIMESTAMP, timestamp: b.at, alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
        ),
      ),
    );
  } catch {
    // No notification permission: the in-app buzz still happens.
  }
}

export async function cancelBells(): Promise<void> {
  try {
    await Promise.all(Array.from({ length: MAX_BELLS }, (_, k) => notifee.cancelNotification(`${BELL_PREFIX}${k}`)));
  } catch {
    // Nothing to cancel.
  }
}
