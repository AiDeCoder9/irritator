import notifee, { AlarmType, AndroidImportance, AndroidVisibility, TriggerType } from 'react-native-notify-kit';

import { reminderFor, type Active, type Input } from './challengeCore';

const CHANNEL = 'irritator-challenge';
const ID = 'challenge-last-day';

/** One reminder, on the last day at 17:30, and only when you are 1 or 2 away. Removed otherwise. Safe to call any time. */
export async function rescheduleChallenge(active: Active | null, inp: Input, now = Date.now()): Promise<void> {
  await notifee.cancelNotification(ID);
  const r = reminderFor(active, inp, now);
  if (!r) return;
  await notifee.createChannel({ id: CHANNEL, name: 'Challenges', importance: AndroidImportance.DEFAULT, visibility: AndroidVisibility.PUBLIC });
  await notifee.createTriggerNotification(
    { id: ID, title: 'So close', body: r.body, data: { route: 'challenges' }, android: { channelId: CHANNEL, pressAction: { id: 'default' } } },
    { type: TriggerType.TIMESTAMP, timestamp: r.at, alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
  );
}
