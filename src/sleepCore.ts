// Bedtime reminder logic: working back from the alarm. Pure, so it can be tested alone.
import { nextOccurrenceBy, time12, timeOnDay } from './phase';

/** `wake` is minutes after midnight. Null means: use the workout alarm. */
export type Sleep = { enabled: boolean; hours: number; wake?: number | null };
export const SLEEP_MIN = 6;
export const SLEEP_MAX = 10;
export const sleepDefaults: Sleep = { enabled: false, hours: 8, wake: null };

const H = 3_600_000;
const MIN = 60_000;

type Plan = { alarmHour: number; alarmMinute: number; dayTimes: (number | null)[]; days: boolean[]; sleep: Sleep };

/** "8 h" or "7.5 h". */
export const hoursText = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1)} h`;

/** The next wake-up: your own wake time when set, otherwise the workout alarm. */
export function wakeAt(s: { sleep: Sleep; alarmAt: number | null }, now: number): number | null {
  const w = s.sleep.wake;
  if (w == null) return s.alarmAt;
  const d = new Date(now);
  d.setHours(Math.floor(w / 60), w % 60, 0, 0);
  if (d.getTime() <= now + 5000) d.setDate(d.getDate() + 1);
  return d.getTime();
}

const clock = (t: number) => {
  const d = new Date(t);
  return time12(d.getHours(), d.getMinutes());
};

/**
 * The next bedtimes, one per upcoming alarm, each `hours` before its alarm. Each has a wind-down 30 minutes earlier.
 * Anything already in the past is left out. Empty when the reminder is off or no alarm days are chosen.
 */
export function bedtimes(s: Plan, now: number, count = 7): { alarmAt: number; bedAt: number; windDownAt: number }[] {
  if (!s.sleep.enabled) return [];
  const w = s.sleep.wake;
  if (w != null) {
    const res: { alarmAt: number; bedAt: number; windDownAt: number }[] = [];
    for (let i = 0; i < count + 3 && res.length < count; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      d.setHours(Math.floor(w / 60), w % 60, 0, 0);
      const alarmAt = d.getTime();
      const bedAt = alarmAt - s.sleep.hours * H;
      if (bedAt > now + 5000) res.push({ alarmAt, bedAt, windDownAt: bedAt - 30 * MIN });
    }
    return res;
  }
  if (!s.days.some(Boolean)) return [];
  const out: { alarmAt: number; bedAt: number; windDownAt: number }[] = [];
  let from = now;
  for (let i = 0; i < count + 3 && out.length < count; i++) {
    const alarmAt = nextOccurrenceBy((d) => timeOnDay(s, d), s.days, from);
    from = alarmAt;
    const bedAt = alarmAt - s.sleep.hours * H;
    if (bedAt > now + 5000) out.push({ alarmAt, bedAt, windDownAt: bedAt - 30 * MIN });
  }
  return out;
}

/** The line shown on Today. Null when the reminder is off or no alarm is set. */
export function sleepLine(s: { sleep: Sleep; alarmAt: number | null }, now: number): string | null {
  const at = wakeAt(s, now);
  if (!s.sleep.enabled || at == null || at <= now) return null;
  const bedAt = at - s.sleep.hours * H;
  if (now < bedAt) return `Bed by ${clock(bedAt)} for ${hoursText(s.sleep.hours)} of sleep.`;
  const left = Math.floor((at - now) / MIN);
  return `Past bedtime. Sleep now and you still get ${Math.floor(left / 60)} h ${left % 60} min.`;
}

export type SleepCardModel = {
  bed: { title: string; detail: string; late: boolean } | null;
  slept: { text: string; pct: number; goal: string; met: boolean } | null;
};

const spanText = (ms: number) => {
  const m = Math.max(0, Math.round(ms / MIN));
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
};

/** What the Today sleep card shows: when to be in bed, and how last night went against your goal. Null when there is nothing to show. */
export function sleepCard(s: { sleep: Sleep; alarmAt: number | null }, now: number, sleptMin: number | null): SleepCardModel | null {
  let bed: SleepCardModel['bed'] = null;
  const at = wakeAt(s, now);
  if (s.sleep.enabled && at != null && at > now) {
    const bedAt = at - s.sleep.hours * H;
    const alarm = clock(at);
    const what = s.sleep.wake != null ? 'wake-up' : 'alarm';
    if (now < bedAt) bed = { title: `Bed by ${clock(bedAt)}`, detail: `For ${hoursText(s.sleep.hours)} of sleep before your ${alarm} ${what}. That is in ${spanText(bedAt - now)}.`, late: false };
    else {
      const left = Math.floor((at - now) / MIN);
      bed = { title: 'Past bedtime', detail: `Sleep now and you still get ${Math.floor(left / 60)} h ${left % 60} min. Your ${what} is at ${alarm}.`, late: true };
    }
  }
  const goalMin = s.sleep.hours * 60;
  const slept = sleptMin != null && sleptMin > 0 ? { text: spanText(sleptMin * MIN), pct: Math.min(100, (sleptMin / goalMin) * 100), goal: hoursText(s.sleep.hours), met: sleptMin >= goalMin } : null;
  return bed || slept ? { bed, slept } : null;
}
