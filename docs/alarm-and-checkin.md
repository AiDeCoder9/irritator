# Alarm, nags and check-in

This is the core of IRRITATOR and the part most likely to break on a real phone, so it is described in detail. Code: `src/alarm.ts`, `src/phase.ts`, `src/ringCore.ts`, `src/motivation.ts`, `src/geofence.ts`, `src/autoCheckInCore.ts`, `src/outsideSave.ts`, `src/gym.ts` and the handlers in `App.tsx`.

## Design rule: state plus clock

The whole alarm is a function of the saved `State` and the current time. `phaseOf(state, now)` decides what the user sees, and every notification is scheduled ahead of time with Android's exact alarms. Nothing depends on the app staying open, so the alarm works with the app swiped away, after a crash, and (because notifications are rescheduled when the app opens) mostly after a reboot.

## Timeline of one alarm day

```
alarmAt ─ ring, re-ring every snoozeMin ─▶ dismiss ─ countdown (countdownMin) ─▶ leave-by ─ late (10 min) ─▶ takeover
                                              │                                      │
                                              └── nag every 5 min (quiet) ───────────┴── nag every 5 min (loud) ──▶
                                              └── leave home ─▶ "on the way" (nags stop)
check in at any point after the alarm ─▶ day done, streak +1, next alarm scheduled
2 hours after leave-by (or after leaving home, or after alarmAt) with no check-in ─▶ recorded as skipped
```

### Constants

| Constant | Value | File |
|---|---|---|
| Snooze choices | 1, 2, 3, 5, 10, 15 min (default 5) | `src/ringCore.ts` |
| Re-ring horizon | 180 min, at most 60 rings | `src/ringCore.ts` |
| Countdown | 5 to 30 min, steps of 5 (default 20) | `src/store.ts` |
| Message every | 5 min | `src/motivation.ts` (`MESSAGE_EVERY_MIN`) |
| Takeover after leave-by | 10 min | `src/theme.ts` (`TAKEOVER_AFTER_MIN`) |
| Skip wait | 30 s and a reason of 3 or more characters | `src/theme.ts` (`SKIP_WAIT_SEC`), `src/screens.tsx` |
| Missed after | 120 min | `src/phase.ts` (`MISSED_AFTER_MIN`) |
| Home left distance | 150 m | `src/gym.ts` (`HOME_LEFT_M`) |
| Geofence radius | gym radius + 75 m, at least 100 m | `src/geofence.ts` |

## Phases

Computed by `phaseOf` in `src/phase.ts`, in this order:

| Phase | When | Screen |
|---|---|---|
| `cleared` | Checked in today and the next alarm is still ahead | Cleared screen |
| `idle` | No alarm set | Normal tabs |
| `waiting` | Before the alarm time | Normal tabs |
| `ringing` | Alarm went off, not dismissed | Ringing screen |
| `later` | `dismissedAt` is in the future ("I'll train later today") | Normal tabs |
| `onway` | You left home after dismissing | On-the-way screen |
| `countdown` | Before leave-by (`dismissedAt + countdownMin`) | Countdown screen |
| `late` | Up to 10 min after leave-by | Countdown screen (late) |
| `takeover` | After that | Full-screen motivation |

A dismissal only counts if it happened after the current `alarmAt`, and "left home" only counts if it happened after that dismissal. Older values belong to an earlier day and are ignored.

The type also lists `verifying`, but `phaseOf` never returns it.

## Notifications scheduled by `src/alarm.ts`

| Id | When | Channel |
|---|---|---|
| `alarm` | `alarmAt`, using `SET_ALARM_CLOCK` (strongest exact alarm), full-screen, looping sound, ongoing | `irritator-alarm` |
| `alarm-r1` … `alarm-r60` | Every `snoozeMin` after `alarmAt` up to 3 hours. Each clears itself 3 s before the next | `irritator-alarm` |
| `nag-1` … `nag-16` | Every 5 min after dismissal until the takeover. Quiet before leave-by, loud after | `irritator-quiet`, `irritator-nag` |
| `nag-takeover` | Leave-by + 10 min, full-screen, looping sound | `irritator-takeover` |
| `verify-done` | Only from `beginVerify`, which is never called | `irritator-nag` |

Nags use `SET_EXACT_AND_ALLOW_WHILE_IDLE`. Nag text is built when it is scheduled, by `messageFor(levelAt(dismissedAt, ts), s)`, from a ladder of messages that grows stronger. Run days use a separate ladder.

### Key functions

- `scheduleAlarm(s, whenMs?)` cancels everything from the last alarm, schedules the next alarm (`nextOccurrenceBy` over `days` and `dayTimes`) and its re-rings, and returns `{ alarmAt, dismissedAt: null, checkedInAt: null, leftHomeAt: null, verify: null }`.
- `topUpRings(s)` re-queues re-rings from now while the alarm is ringing. It runs when the ringing screen opens and when the snooze setting changes, not on every app start.
- `dismissAlarm(s)` stops ringing and schedules the nags. The caller saves `dismissedAt` first so the countdown always starts.
- `checkIn(s, note?)` cancels nags, schedules the next alarm, adds 1 to the streak, updates `bestStreak` and writes a `done` history entry.
- `skipToday(s)` cancels nags, schedules the next alarm, sets the streak to 0 and writes `skipped`.
- `excuseToday(s, why)` cancels nags, schedules the next alarm, keeps the streak and writes `excused` with the reason.
- `closeToday()` hides the cleared screen by setting `checkedInAt` to null.

## Streak rules today

| Event | Streak | History |
|---|---|---|
| Check in | +1, `bestStreak` updated | `done` |
| Skip (30 s wait and typed reason) | 0 | `skipped`, reason not saved |
| Excuse (Injured, Sick, Travelling) | Unchanged | `excused` with reason |
| Missed (2 h, app open) | 0 | `skipped` |
| Several alarm days pass with the app closed | 0 once, when the app next opens | One `skipped`; the other days have no entry |
| Rest day (alarm off that weekday) | Unchanged | No entry |
| Settings "Days in a row" stepper | Set directly | None; `bestStreak` not touched |

The missed-day check (`isMissed`) runs only while the app is open, from a one-second clock in `App.tsx`. These rules are the starting point for [Fair streaks](specs/01-fair-streaks.md).

## Check-in

### Manual ("I'm at the gym")

`verifiedCheckIn` in `App.tsx`:

1. Run days ask for one line about the run first (Run done screen), which also looks for a recent run in Health Connect.
2. `checkAtGym` (`src/gym.ts`) gets the location and passes if you are within the radius plus up to 50 m of GPS accuracy of **any** saved gym. It always passes on run days, when "Check my location" is off, or when no gym is saved.
3. On gym days it starts today's gym visit and schedules a "log your workout" reminder at the planned session length plus 15 minutes.
4. It calls `checkIn`.

### Automatic (background geofence)

Needs `bgLeave` on, background location ("Allow all the time") granted, and at least one place saved.

- `syncGeofences(s)` registers regions with Android: home (exit only) and the first 5 gyms (enter when `autoCheckIn` is on, and exit). With the setting off or no permission, geofencing stops.
- The task `irritator-geofence` (defined in `src/geofence.ts`, loaded from `index.ts`) runs on enter and exit even with the app closed.
- **Enter a gym:** `handleEnter` checks `shouldAutoCheckIn` (setting on, background on, the alarm has rung, today not cleared, and today is a gym day). If so it starts the visit, calls `checkIn`, schedules the log reminder at +75 minutes and shows a "checked in" notification. It never opens or locks anything. Run days stay manual.
- **Exit home:** during countdown, late or takeover, cancels nags and saves `leftHomeAt`.
- **Exit a gym:** ends the visit, and if today's workout is not finished shows a "log your workout" notification.
- Errors in the task are swallowed; the open app still does its own foreground checks.

### Foreground watches

While the app is open, `App.tsx` also polls location every 15 seconds during countdown, late and takeover to see you leave home, and every 3 minutes during a gym visit to see you leave the gym.

### The old 20-minute verification

`src/verifyCore.ts` and `src/verifyScreen.tsx` describe a check that needed you to stay 20 minutes at the gym (once also 100 steps). `beginVerify` is imported but never called and `phaseOf` never returns `verifying`, so this flow is unreachable today. The gap review describes it as current; it is not. Either remove it or wire it back in on purpose (see [Known issues](known-issues.md)).

## Background saves and the PR #1 fix

**Problem (fixed in PR #1, commit 5465bdb):** the geofence task runs in the same JavaScript runtime as the open app when the app is in the background. The task saved the automatic check-in to storage, but the open app still held its old state in memory. On its next change the app saved `{ ...oldState, ...patch }`, overwriting the check-in. The user then got nagged and could lose the streak even though they were at the gym.

**Fix:** `src/outsideSave.ts` is a small listener registry. The geofence task saves through `saveOutside` and `saveWorkoutsOutside`, which save and then call `announceOutsideSave(key, value)`. The open app subscribes with `onOutsideSave(STATE_KEY, setState)` in `App.tsx` and `onOutsideSave(WORKOUTS_KEY, setW)` in `useWorkouts` (`src/workoutScreen.tsx`), so it adopts the saved value as its own copy before any later save.

**Tests:** `tests/outsideSave.test.ts` simulates storage and the app's copy and checks the background check-in survives. `tests/autoCheckIn.test.ts` covers `shouldAutoCheckIn`.

**Limits:**

- It only helps when the task runs in the same runtime as the open app. When the app is fully closed there is no in-memory copy to go stale, so there is nothing to fix.
- Only `state` and `workouts` are covered. Any new data written from the background (for example a buddy message log or a streak freeze earned in the background) must use the same pattern.

## Android settings the alarm depends on

From the setup notes in the old README and `src/alarm.ts`:

- Notifications allowed, including lock-screen and full-screen notifications.
- "Alarms & reminders" (exact alarm permission) on. `ensurePermissions` opens the setting when it is off.
- Battery: Unrestricted, and on Samsung add IRRITATOR to "Never sleeping apps". `openBatterySettings` opens the right screen.
- Location "Allow all the time" for background leave and auto check-in.
- `plugins/withLockScreen.js` sets `showWhenLocked` and `turnScreenOn` on the main activity.

Releasing on Google Play will need a policy reason for background location, exact alarms and full-screen intents.
