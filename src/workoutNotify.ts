import notifee, { AlarmType, AndroidImportance, AndroidVisibility, TriggerType } from 'react-native-notify-kit';

const CHANNEL = 'irritator-logworkout';
const TIMED = 'log-workout-timed';
const LEFT = 'log-workout-left';

async function channel() {
  await notifee.createChannel({ id: CHANNEL, name: 'Log your workout', importance: AndroidImportance.DEFAULT, visibility: AndroidVisibility.PUBLIC });
}

/** A reminder for when the session should be over, in case the phone never sees you leave. */
export async function scheduleLogReminder(at: number): Promise<void> {
  await channel();
  await notifee.createTriggerNotification(
    { id: TIMED, title: 'Done training?', body: 'Log your workout before you forget it.', data: { route: 'workout' }, android: { channelId: CHANNEL, pressAction: { id: 'default' } } },
    { type: TriggerType.TIMESTAMP, timestamp: at, alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
  );
}

export async function cancelLogReminder(): Promise<void> {
  await notifee.cancelNotification(TIMED);
}

/** Shown right away when the phone sees you leave the gym with nothing logged. */
export async function notifyLeftGym(): Promise<void> {
  await cancelLogReminder();
  await channel();
  await notifee.displayNotification({ id: LEFT, title: 'You left the gym', body: "You haven't logged your workout. It takes a minute.", data: { route: 'workout' }, android: { channelId: CHANNEL, pressAction: { id: 'default' } } });
}

/** Shown when the phone checked you in on arrival. */
export async function notifyCheckedIn(gymName?: string): Promise<void> {
  await channel();
  await notifee.displayNotification({ id: 'checked-in', title: 'Checked in', body: gymName ? `You are at ${gymName}. Drink some water before you start.` : 'You are at the gym. Drink some water before you start.', data: { route: 'workout' }, android: { channelId: CHANNEL, pressAction: { id: 'default' } } });
}

const SIP = 'workout-sip';
/** A nudge if you have not had a drink by then. Re-armed after every drink, so it never stacks up. */
export async function scheduleSipNudge(at: number, ml = 0): Promise<void> {
  await channel();
  await notifee.createTriggerNotification(
    { id: SIP, title: 'Time for a sip', body: ml ? `Have a sip, about ${ml} ml, between sets.` : 'You have not logged water for a while. A few sips between sets.', data: { route: 'workout' }, android: { channelId: CHANNEL, pressAction: { id: 'default' } } },
    { type: TriggerType.TIMESTAMP, timestamp: at, alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } },
  );
}
export async function cancelSipNudge(): Promise<void> {
  await notifee.cancelNotification(SIP);
}
