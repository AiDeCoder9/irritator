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
