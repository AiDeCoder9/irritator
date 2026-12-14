// Notice you leaving home or the gym with the app closed, using Android's own geofencing.
// The phone wakes this task on a region exit; it then does what the open app would have done.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { cancelNags, checkIn } from './alarm';
import { shouldAutoCheckIn } from './autoCheckInCore';
import { HOME_LEFT_M } from './gym';
import { announceOutsideSave, STATE_KEY, WORKOUTS_KEY } from './outsideSave';
import { phaseOf } from './phase';
import { loadState, saveState, type State } from './store';
import { ymd } from './progressCore';
import { endVisit, loadWorkouts, saveWorkouts, startVisit, type Workouts } from './workout';
import { notifyCheckedIn, notifyLeftGym, scheduleLogReminder } from './workoutNotify';

export const GEOFENCE_TASK = 'irritator-geofence';
const HOME_ID = 'home';
const GYM_PREFIX = 'gym:';

/** Android does not report regions smaller than about 100 m reliably. */
const radius = (m: number) => Math.max(100, Math.round(m));

export function regionsFor(s: State): Location.LocationRegion[] {
  const out: Location.LocationRegion[] = [];
  if (s.home) out.push({ identifier: HOME_ID, latitude: s.home.lat, longitude: s.home.lng, radius: radius(HOME_LEFT_M), notifyOnEnter: false, notifyOnExit: true });
  for (const g of s.gyms.slice(0, 5)) out.push({ identifier: GYM_PREFIX + g.id, latitude: g.lat, longitude: g.lng, radius: radius(s.gymRadius + 75), notifyOnEnter: s.autoCheckIn, notifyOnExit: true });
  return out;
}

/** This task can run while the app is open in the background, so every save here tells the open app. */
function saveOutside(s: State) {
  saveState(s);
  announceOutsideSave(STATE_KEY, s);
}
function saveWorkoutsOutside(w: Workouts) {
  saveWorkouts(w);
  announceOutsideSave(WORKOUTS_KEY, w);
}

/** What to do when the phone says you left a region. Exported so it can be tested without the phone. */
export async function handleExit(identifier: string, now = Date.now()): Promise<void> {
  if (identifier === HOME_ID) {
    const s = loadState();
    if (s.home && ['countdown', 'late', 'takeover'].includes(phaseOf(s, now))) {
      await cancelNags();
      saveOutside({ ...loadState(), leftHomeAt: now });
    }
    return;
  }
  if (identifier.startsWith(GYM_PREFIX)) {
    const w = loadWorkouts();
    if (w.visit && !w.visit.left) {
      saveWorkoutsOutside(endVisit(w));
      if (!w.sessions[ymd(now)]?.finishedAt) await notifyLeftGym();
    }
  }
}

/** Arriving at a saved gym after the alarm: check in, start the visit, say so. Never locks or opens anything. */
export async function handleEnter(identifier: string, now = Date.now()): Promise<void> {
  if (!identifier.startsWith(GYM_PREFIX)) return;
  const s = loadState();
  if (!shouldAutoCheckIn(s, now)) return;
  const gym = s.gyms.find((g) => GYM_PREFIX + g.id === identifier);
  saveWorkoutsOutside(startVisit(loadWorkouts(), now, gym?.id ?? null));
  saveOutside({ ...s, ...(await checkIn(s)) });
  await scheduleLogReminder(now + 75 * 60_000).catch(() => {});
  await notifyCheckedIn(gym?.label);
}

TaskManager.defineTask(GEOFENCE_TASK, async ({ data, error }) => {
  if (error) return;
  const e = data as { eventType?: Location.GeofencingEventType; region?: { identifier?: string } } | undefined;
  const id = e?.region?.identifier;
  if (id && (e?.eventType === Location.GeofencingEventType.Exit || e?.eventType === Location.GeofencingEventType.Enter)) {
    try {
      if (e?.eventType === Location.GeofencingEventType.Enter) await handleEnter(id);
      else await handleExit(id);
    } catch {
      // The open app still checks on its own.
    }
  }
});

export async function backgroundAllowed(): Promise<boolean> {
  try {
    return (await Location.getBackgroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Asks for foreground, then "all the time". On Android 11 and later the second step opens Settings. */
export async function askBackground(): Promise<boolean> {
  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (!fg.granted) return false;
    return (await Location.requestBackgroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Keep the watched regions in step with the saved places. Off, or no permission: nothing is watched. */
export async function syncGeofences(s: State): Promise<void> {
  try {
    const running = await Location.hasStartedGeofencingAsync(GEOFENCE_TASK).catch(() => false);
    const regions = regionsFor(s);
    if (!s.bgLeave || !regions.length || !(await backgroundAllowed())) {
      if (running) await Location.stopGeofencingAsync(GEOFENCE_TASK);
      return;
    }
    await Location.startGeofencingAsync(GEOFENCE_TASK, regions);
  } catch {
    // Without this the app falls back to checking while it is open.
  }
}
