import notifee, { AlarmType, AndroidImportance, AndroidVisibility, TriggerType } from 'react-native-notify-kit';

import { nextWeekly, type Prefs } from './bodyExtraCore';

const CHANNEL = 'irritator-measure';
const IDS = ['measure-0', 'measure-1', 'measure-2', 'measure-3'];

/** Schedules the next four weekly measuring reminders, or removes them when switched off. Safe to call any time. */
export async function rescheduleMeasure(r: Prefs['remind'], now = Date.now()): Promise<void> {
  for (const id of IDS) await notifee.cancelNotification(id);
  if (!r.on) return;
  await notifee.createChannel({ id: CHANNEL, name: 'Weekly measuring', importance: AndroidImportance.DEFAULT, visibility: AndroidVisibility.PUBLIC });
  const times = nextWeekly(now, r.day, r.hour, IDS.length);
  for (let i = 0; i < times.length; i++) {
    await notifee.createTriggerNotification(
      {
        id: IDS[i],
        title: 'Time to log your weight',
        body: 'Weigh in and measure your waist. It takes a minute.',
        data: { route: 'logToday' },
        android: { channelId: CHANNEL, pressAction: { id: 'default' } },
      },
      { type: TriggerType.TIMESTAMP, timestamp: times[i], alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
    );
  }
}
