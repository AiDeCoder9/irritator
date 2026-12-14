# Spec 2: Shrink, don't skip

Status: proposed. Rank 2 in the [Roadmap](../roadmap.md). Effort: medium (about 1 to 2 weeks). Best built after [Fair streaks](01-fair-streaks.md), because it adds a new kind of day to the same history.

## Problem

At the hardest moment (the takeover screen, or a bad morning) the only choices are to go to the gym for a full session or to type a reason and skip. Skipping resets the streak, so a tired person who will not do a full session has no good option. Duolingo raised day-14 retention by lowering the bar to one lesson on hard days; the same idea fits here.

## Goal

Offer a **15-minute session** as a smaller yes. It keeps the streak alive but counts for less than a full session, so it is not a way to game the app.

## User behaviour

### Where the offer appears

1. **Skip flow:** on the takeover screen (and the "Skip today" link from countdown and on-the-way), above the typed skip reason, a large button: **Do 15 minutes instead**. Skipping still works as today.
2. **Short-sleep mornings:** when Health Connect shows last night's sleep at least 90 minutes under your sleep goal, the ringing and countdown screens show a line: "You slept 5 h 10 min. A 15-minute session still counts." with the same button.
3. **Excuse screen** once the monthly excuse cap is reached ([Fair streaks](01-fair-streaks.md)).

### Doing the mini session

1. Pick **At the gym** or **At home**. At home uses no equipment; at the gym uses today's planned equipment.
2. The app builds a short session from today's plan: 3 or 4 compound exercises from the day's focus, 2 working sets each, short rests. For "At home" it uses bodyweight versions.
3. A 15-minute timer runs on the workout screen, which looks like a normal workout with a "Mini session" title. Nags stop while it runs, as they do after check-in.
4. The session counts when **both** the timer reaches 15 minutes and at least 6 sets are ticked. Then the day is recorded and the next alarm is scheduled.
5. Leaving early, or not ticking enough sets, before the miss window ends: the day is not counted. Closing the app does not stop the timer, because it is worked out from a saved start time.

### How a mini day counts

- The streak continues (+1), so the person's main reward is safe.
- It shows as a **half-filled cell** in the last-14-days strip and counts **0.5** in weekly consistency, the weekly review and challenges.
- It does not count toward the 14-day run that earns a freeze ([Fair streaks](01-fair-streaks.md)), so full sessions stay more valuable.
- At most **2 mini sessions per week**. After that the button is replaced by a line saying the limit is reached.
- Achievements: a mini session counts as "went" but not as a "workout logged" for the logging ladder. (Decision for Sajan.)

## Where it goes in the code

| Change | File |
|---|---|
| Build a mini session from today's plan: call `makePlan` with `minutes: 15` and the chosen equipment, or pick the first compound exercises from `todayOf(plan, now)` and cut sets to 2 | `src/planCore.ts` (new `miniSession`), or a new `src/miniCore.ts` |
| Mini session state and the "counts?" rule (timer plus sets) | `src/miniCore.ts` (new, pure) |
| `checkInMini(s)` that cancels nags, records the day with `size: 'mini'`, adds 1 to the streak and schedules the next alarm | `src/alarm.ts` |
| Start and finish from the alarm screens; stop nags while running; missed-day effect must not fire while a mini runs | `App.tsx` |
| Button on takeover, countdown and on-the-way; sleep line on ringing and countdown | `src/screens.tsx` |
| Workout screen in mini mode (timer, title, set counter) | `src/workoutScreen.tsx` |
| Half cells and 0.5 weighting | `src/progressCore.ts`, `src/progressScreen.tsx`, `src/reviewCore.ts`, `src/challengeCore.ts`, `src/achievementsCore.ts` |
| Short-sleep check (last night vs goal) | `src/sleepCore.ts` (`sleepCard` already compares) and `App.tsx` (`lastNight`) |

The plan generator already supports `equipment: 'none'` and `countFor` already returns at least 4 exercises for short sessions, so building the session needs little new logic.

## Data changes

```ts
// src/progressCore.ts DayEntry
size?: 'full' | 'mini';   // missing means full

// src/store.ts State
mini: { startAt: number; where: 'gym' | 'home' } | null;   // a mini session in progress

// src/workoutCore.ts Session
mini?: boolean;           // the logged sets of a mini session
```

- `mini` in `State` should be added to the `TRANSIENT` list in `src/backupCore.ts`, like `verify`, so a restore never resumes an old session.
- Mini sessions are logged in `irritator.workouts.v1` like any workout. Because sessions are keyed by date, a mini session and a later full session on the same day merge. Prefer the full session's title when merging.
- Update [Data model](../data-model.md).

## Edge cases

- **Started a mini, then went to the gym:** if a normal check-in happens while a mini runs, the mini is dropped and the day is a full `done`.
- **Auto check-in by geofence during a home mini:** same as above.
- **Run days:** offer a 15-minute run instead, checked through Health Connect like a normal run day (a run of at least 10 minutes already counts for the run check-in, so decide whether 15 minutes is the bar).
- **Plan hidden or no plan:** use a fixed fallback list of bodyweight exercises.
- **Injury flags (`avoid`):** must pass through to the mini session builder.
- **Eating-disorder flag:** no change; the mini session has no calorie content.
- **Weekly cap across the week boundary:** count by the same week definition the weekly review uses.
- **Time limit:** a mini must finish before the miss window ends (2 hours after leave-by), or it becomes a miss.

## Tests

`tests/miniCore.test.ts`: counts only with time and sets; weekly cap; mini plus full on the same day; streak +1 but no freeze progress; half weight in stats.

## Decisions for Sajan

1. Does a mini day add 1 to the streak (this spec) or only protect it (0)?
2. Weekly cap of 2.
3. Should home minis need a location check of any kind? This spec trusts the timer and ticked sets.
4. Do minis count for the "went" achievement ladder?
