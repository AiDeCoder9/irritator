# Spec 1: Fair streaks

Status: proposed. Rank 1 in the [Roadmap](../roadmap.md). Effort: small to medium (about 3 to 5 days including tests).

## Problem

The streak is the main reward in IRRITATOR, and today it is both too harsh and too easy to game:

- **Too harsh:** one skip, or one missed day, sets the streak to 0 (`skipToday` in `src/alarm.ts`). Research on streak design (Mobbin's study of 859 streak designs, Duolingo's own reports) finds that one missed day does little harm to a habit, but losing a long streak makes people quit.
- **Too easy:** "Injured, Sick, Travelling" excuses keep the streak with no limit (`excuseToday`).
- **Unclear:** a missed day is written as `skipped`, so the history cannot tell "I chose to skip" from "I never opened the app". When the app is closed for several alarm days, only one entry is written.

## Goal

Keep people going after a bad day without making skipping free. Three rules:

1. **Streak freezes:** earned by showing up, used automatically on a missed day.
2. **48-hour make-up:** an extra session within 48 hours of a miss saves the streak.
3. **Excuse cap:** a monthly limit on excused days.

## User behaviour

### Earning freezes

- You earn **1 freeze for every 14 days in a row with no skip or miss** (rest days and excused days do not break the run, and do not count as misses). The counter is shown as a small snowflake chip next to the streak on Today and Progress.
- You can hold **at most 2** freezes. At 2, the "next freeze in N days" line changes to "Freezes full".
- When a freeze is earned, show a short popup like the achievements popup: "You earned a streak freeze. It covers one missed day."

### When a day goes wrong

A scheduled day goes wrong when you skip it or miss it (2 hours after leave-by, as today).

1. The day is written to history as `skipped` (you pressed Skip) or `missed` (you never checked in).
2. The streak is **not** reset yet. It is marked **at risk** for 48 hours from the end of that day's window (leave-by + 2 h, or the skip time).
3. Today and Progress show: "Streak at risk. Train before Thursday 7:40 to keep your 23 days." with a button **Make up a session**.
4. Within the 48 hours:
   - **Make up:** you check in at a gym (or log a run) outside your normal alarm, using the Make up button. The missed day is marked `madeUp`, the streak continues from where it was, and a notification confirms it. A make-up check-in does **not** add 1 to the streak; it only saves it.
   - A normal check-in on your next scheduled day does **not** count as the make-up. It counts for its own day. (Otherwise make-ups would be automatic.)
5. When the 48 hours end with no make-up:
   - If you hold a freeze, one is used automatically. The day is marked `frozen`, the streak continues, and you get a notification: "A freeze covered Tuesday. 1 freeze left."
   - Otherwise the streak resets to 0, as today.
6. The skip screen changes its line from "resets your streak to 0" to the true outcome, for example "You have 48 hours to make it up, and 1 freeze left".

### Excuse cap

- At most **4 excused days per calendar month**.
- The excuse screen shows "2 of 4 excuses left this month".
- When none are left, the three chips are disabled and the screen says "No excuses left this month. You can skip, or do a 15-minute session instead" (links to [Shrink, don't skip](02-shrink-dont-skip.md) once it exists).
- An excused day neither earns toward a freeze nor breaks the 14-day run.

### Days the app was closed

When the app opens, it writes a `missed` entry for **every** scheduled day since the last history entry that has no result, not just one. Each opens its own 48-hour window, which may already have ended; in that case freezes are applied oldest first, then the streak resets if they run out.

## Where it goes in the code

| Change | File |
|---|---|
| New pure module with all rules: earning freezes, at-risk windows, make-up, applying freezes, excuse count, catch-up of closed-app days | `src/streakCore.ts` (new) |
| `skipToday` stops setting the streak to 0; it records the skip and opens the at-risk window. Save the typed reason as the entry's `note` | `src/alarm.ts` |
| `excuseToday` refuses when the monthly cap is reached | `src/alarm.ts` |
| New `missToday` used by the missed-day effect instead of `skipToday` | `src/alarm.ts`, `App.tsx` |
| New `makeUp(s)` that marks the at-risk day `madeUp` | `src/alarm.ts` |
| On app start and every minute, call `settleStreak(state, now)` from `streakCore` to expire windows, use freezes and earn freezes | `App.tsx` |
| Pass the typed skip reason through `onSkip(why)` | `src/screens.tsx` (`TakeoverScreen`), `App.tsx` |
| Snowflake chip, at-risk banner and Make up button on Today | `src/screens.tsx` (`TodayScreen`) |
| Excuse screen counter and disabled state | `src/screens.tsx` (`ExcuseScreen`) |
| New cell states for missed, frozen and made-up days | `src/progressCore.ts` (`lastDays`, `statsOf`), `src/progressScreen.tsx` |
| Notifications for "at risk", "window ends in 6 hours", "freeze used" | `src/alarm.ts` or a new `src/streakNotify.ts` |
| The background geofence check-in must respect the make-up mode | `src/geofence.ts`, `src/autoCheckInCore.ts` |

## Data changes

All additive, so old saved data and old backups still load.

```ts
// src/progressCore.ts
type Result = 'done' | 'skipped' | 'excused' | 'missed';
type DayEntry = {
  date: string; result: Result; at: number; kind?: 'gym' | 'run'; note?: string;
  saved?: 'madeUp' | 'frozen';  // how a skipped or missed day was saved, if it was
};

// src/store.ts State
freezes: number;                 // default 0, max 2
freezeRunStart: string | null;   // 'YYYY-MM-DD' the current 14-day run began
atRisk: { date: string; until: number; streakBefore: number } | null;
```

- `streak` keeps its meaning (days completed in a row). While `atRisk` is set, show `atRisk.streakBefore`.
- Every reader of `result` must handle `missed` and `saved`: `src/progressCore.ts`, `src/reviewCore.ts`, `src/challengeCore.ts`, `src/achievementsCore.ts`, `src/formCore.ts`, `src/planScreens.tsx` (auto-adjust counts). A `missed` day counts like `skipped` everywhere except the history label. A day with `saved` counts as not breaking the streak but not as a done session.
- Do not add the new fields to the `TRANSIENT` list in `src/backupCore.ts`. `freezes`, `freezeRunStart` and `atRisk` should all survive a restore; `atRisk.until` is an absolute time, so it stays correct.
- Update [Data model](../data-model.md).

## Edge cases

- **Two misses inside one window:** each day has its own window. A make-up saves the oldest at-risk day first. Only one `atRisk` is shown at a time; the field may need to become a list if two windows overlap. Decide during build; a list is safer.
- **Make-up on a rest day:** allowed and expected; that is the easiest time.
- **Make-up and auto check-in:** arriving at the gym on a non-alarm day while a window is open should offer the make-up through a notification, not apply it silently.
- **Schedule changes:** turning a weekday off after it was missed does not remove the `missed` entry.
- **History trimming:** `addEntry` drops entries older than 120 days. Freeze counting only needs the last 14 days, so this is fine.
- **Settings "Days in a row" stepper:** should clear `atRisk`, and should also set `bestStreak` to the higher value. Or remove the stepper.
- **Restore from backup:** restoring an old backup without the new fields gives 0 freezes and no window.
- **Clock changes and travel:** windows use absolute times (`until` in ms), so time zone changes do not stretch them. Dates in history stay local.
- **App closed past a window's end:** `settleStreak` runs on open and applies the result in order.
- **Run days:** make-up can be a run, checked the same way as a normal run day.

## Tests

New `tests/streakCore.test.ts`, covering at least: earning a freeze at 14 days and capping at 2; a miss made up inside 48 hours; a miss covered by a freeze; a miss with no freeze resets; two misses with one freeze; excuse cap at the month boundary; catch-up after the app was closed for 5 days; excused days neither earning nor breaking.

## Decisions for Sajan

These change how strict the app feels, so they are yours:

1. Should an **active skip** be saveable by a make-up and a freeze, or only a **miss**? This spec allows both, because the 30-second typed skip is already friction. Allowing only misses keeps skipping painful.
2. Freeze rate and cap: 1 per 14 days, max 2.
3. Excuse cap: 4 a month.
4. Should the Settings "Days in a row" stepper stay?
