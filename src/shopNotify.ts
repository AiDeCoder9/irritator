import notifee, { AlarmType, AndroidImportance, AndroidVisibility, TriggerType } from 'react-native-notify-kit';

import { nextFirsts } from './shopCore';

const CHANNEL = 'irritator-shop';
const IDS = ['shop-0', 'shop-1', 'shop-2'];

/** Schedules the next three "new month" reminders (the 1st at 9:00), or removes them when switched off. Safe to call any time. */
export async function rescheduleShop(on: boolean, now = Date.now()): Promise<void> {
  for (const id of IDS) await notifee.cancelNotification(id);
  if (!on) return;
  await notifee.requestPermission();
  await notifee.createChannel({ id: CHANNEL, name: 'New month shopping list', importance: AndroidImportance.DEFAULT, visibility: AndroidVisibility.PUBLIC });
  const times = nextFirsts(now, IDS.length);
  for (let i = 0; i < times.length; i++) {
    await notifee.createTriggerNotification(
      {
        id: IDS[i],
        title: 'New month, new shopping list',
        body: 'Your list for this month is ready to plan. It takes a minute.',
        data: { route: 'shop' },
        android: { channelId: CHANNEL, pressAction: { id: 'default' } },
      },
      { type: TriggerType.TIMESTAMP, timestamp: times[i], alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
    );
  }
}
