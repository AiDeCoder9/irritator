# Fix plan for the known issues

This is a plan only. No fix has started. It covers every item in [Known issues](known-issues.md), checked against `main` at `ade95d8` (the code is the same as `5465bdb`; PR #2 only added docs, and the check-in fix from PR #1 was already in).

**Status:** Batch 0 is merged. Batches 1 and 2 are merged and Batches 3 and 4 are merged and Batch 5 is in its pull request. All untested on a phone. The rest is not started. The [decisions](#decisions) at the end are open.

## Summary

Every issue on the known-issues list still holds. Two more were found while planning, and are now on that list too:

- Food entries are deleted after 30 days (`src/food.ts`) and drinks after 14 days (`src/water.ts`). The [data model](data-model.md#retention-summary) records this, but it limits any long-term food or water chart.
- CI publishes the over-the-air update before any test runs, and the tests in `tests/` never run at all. A merge to `main` reaches installed phones within minutes.

The fixes are grouped into six batches. Each batch is one pull request, merged in this order:

| # | Batch | Why this order | Effort |
|---|---|---|---|
| 0 | [Safety net](#batch-0-safety-net) | Every later fix needs tests to land safely | About half a day |
| 1 | [Streak and check-in](#batch-1-streak-and-check-in) | Wrong streaks and history break the app's core promise | About 1.5 days |
| 2 | [Data that disappears](#batch-2-data-that-disappears) | Lost history cannot be recovered later | About 1 day |
| 3 | [Wrong workout and body numbers](#batch-3-wrong-workout-and-body-numbers) | Wrong but recoverable | About 1.5 days |
| 4 | [Health Connect, reminders and challenges](#batch-4-health-connect-reminders-and-challenges) | Annoying, lower stakes | About 1 day |
| 5 | [Cleanup](#batch-5-cleanup) | No user-visible effect, easiest once the rest is stable | About 1 day |

Bigger structural work is in [Later](#later-with-the-roadmap-foundation). It belongs with the roadmap's foundation step.

Effort key: **S** is under an hour, **M** is about half a day, **L** is a day or more. Severity: **S1** loses data, **S2** gives a wrong streak, history or check-in, **S3** is wrong behaviour with a workaround.

### A nuance found while checking

The form score's 400-day stop (`src/formCore.ts`) cannot happen today, because history is trimmed to 120 days, so the loop never starts more than 120 days back. It becomes real as soon as Batch 2 keeps all history, so Batch 3 fixes it.

## Batch 0: Safety net

Every merge to `main` type-checks, publishes an over-the-air update, then builds the APK. The code these fixes touch most (`phaseOf`, `isMissed`, `checkIn`, `skipToday`, `excuseToday`, `closeToday`) has no tests.

| Step | Approach | Files | Effort |
|---|---|---|---|
| Add a test runner | Add `tsx` as a dev dependency and a `test` script that runs every `tests/*.test.ts`. The tests already use `node:assert`, so no framework is needed. | `package.json`, `package-lock.json` | S |
| Run tests in CI | Add a "Test" step after type-check and before the over-the-air update, so a failing test stops both the update and the APK. | `.github/workflows/build-apk.yml` | S |
| Type-check the tests | Add `tsconfig.test.json` that includes `tests/`, and run it in CI. | `tsconfig.test.json`, workflow | S |
| Cover the streak core | Split the pure state math out of `src/alarm.ts` (which calls notification code) into `src/alarmCore.ts`, then test `phaseOf`, `isMissed`, `checkIn`, `skipToday`, `excuseToday` and `closeToday` with a fixed clock. | `src/alarm.ts`, new `src/alarmCore.ts`, new `tests/streak.test.ts` | M |
| Cover backup | Round-trip test: make a backup, restore it, compare every storage key. This catches the missing body preferences. | new `tests/backup.test.ts` | S |

**Done in the Batch 0 PR:** `npm test` (runs every `tests/*.test.ts` with `tsx`), `tsconfig.test.json`, a CI type-check and test step before the over-the-air update, `src/alarmCore.ts` with `tests/streak.test.ts`, and `tests/backup.test.ts` (round trip, plus a check that every saved storage key is in the backup). `tests/planEngine.test.ts` was already failing on main ("with an extra exercise"); it is listed as a known failure in `tests/run.mjs` and should be fixed separately. The backup test lists `irritator.bodyprefs.v1` as a known gap until Batch 2.

**Test:** push the PR and see the new CI step pass, then break one assertion on purpose and see it fail. (Checked locally: a broken assertion makes `npm test` exit non-zero.)

## Batch 1: Streak and check-in

### 1. Missed days are only noticed while the app is open, and are saved as skips (S2)

- **Cause:** the missed-day effect in `App.tsx` checks `isMissed` for the current alarm only, then calls `skipToday`, which schedules the next alarm from now. Days in between get no entry, and the one entry written says `skipped`.
- **Fix:** add a `missed` result next to `done`, `skipped` and `excused`. On launch and whenever the app comes to the front, walk every scheduled alarm day from the last alarm up to now (the unused `nextOccurrenceBy` in `src/phase.ts` already finds these) and write a `missed` entry for each day that has none. Reset the streak once. Depends on [decision 1](#decisions).
- **Files:** `src/progressCore.ts` (result type, calendar cells, colours), `src/phase.ts`, `src/alarm.ts` or `src/alarmCore.ts`, `App.tsx`, `src/challengeCore.ts` and the achievements code wherever `result` is read.
- **Test:** unit test where the app is "closed" across 3 alarm days gives 3 `missed` entries and a streak of 0. On a phone: force-stop the app across two alarm times, reopen, check the calendar.
- **Effort:** M to L.

### 2. The typed skip reason is thrown away (S2)

- **Cause:** `TakeoverScreen` in `src/screens.tsx` keeps `why` in local state, but `onSkip` takes no argument.
- **Fix:** `onSkip(why)` passes it to `skipToday(s, why)`, which saves it as the entry's `note`, the same way excuses already do. Show it in the day's detail.
- **Files:** `src/screens.tsx`, `App.tsx`, `src/alarm.ts`.
- **Test:** unit test that the note is saved; on a phone, skip with a reason and find it in history.
- **Effort:** S.

### 3. The Log button can disappear after closing the cleared screen (S2)

- **Cause:** `closeToday` sets `checkedInAt` to null to leave the cleared screen, but `checkedInToday` in `App.tsx` reads `checkedInAt` to keep the Log button.
- **Fix:** add a `clearedClosedAt` field. `closeToday` sets it instead of wiping `checkedInAt`, and `phaseOf` shows the cleared screen only while `clearedClosedAt` is older than the check-in.
- **Files:** `src/store.ts`, `src/alarm.ts`, `src/phase.ts`.
- **Test:** unit test of `phaseOf` after closing; on a phone, check in, close the cleared screen, see Log still there.
- **Effort:** S.

### 4. Check-in passes anywhere when no gym is saved (S2)

- **Cause:** `checkAtGym` in `src/gym.ts` returns ok when there is no gym.
- **Fix:** on a gym day with no gym saved, offer "Save this spot as my gym" and check in there. Depends on [decision 3](#decisions).
- **Files:** `src/gym.ts`, the check-in handler in `App.tsx`.
- **Test:** unit test for the no-gym case; phone check.
- **Effort:** S.

### 5. Re-rings may not be queued after a reboot (S3)

- **Cause:** `topUpRings` runs only when `RingingScreen` mounts or the snooze setting changes.
- **Fix:** also call it on app start and when the app comes to the front, while the alarm is ringing and not dismissed.
- **Files:** `App.tsx`.
- **Test:** phone only, since it needs a reboot.
- **Effort:** S plus a phone test.

### 6. The streak can be edited directly in Settings (S3)

- **Fix:** remove the "Days in a row" stepper in `src/screens.tsx` ([decision 4](#decisions)). If it stays, it should also raise `bestStreak` and write a note to history.
- **Effort:** S.

### 7. Excuses have no limit (S3)

- The [fair streaks spec](specs/01-fair-streaks.md) already lists the cap as an open choice. The suggested default is to leave it to that spec ([decision 2](#decisions)).

## Batch 2: Data that disappears

### 8. History keeps only 120 days (S1)

- **Cause:** `addEntry` in `src/progressCore.ts` drops entries older than 120 days, so lifetime counts fall and badges can be announced again.
- **Fix:** keep every entry. One entry is about 100 bytes, so 10 years is well under 1 MB.
- **Test:** unit test that a 200-day-old entry survives.
- **Effort:** S.

### 9. Workouts keep only 120 sessions (S1)

- **Cause:** `finish` in `src/workoutCore.ts` deletes the oldest sessions past 120.
- **Fix:** keep every session ([decision 6](#decisions)). Check that charts and stall detection read only recent sessions, so they stay fast.
- **Test:** unit test with 200 sessions; time the progress screen on a phone with a large generated file.
- **Effort:** M.

### 10. Body preferences are not in backups (S1)

- **Cause:** `irritator.bodyprefs.v1` is missing from `KEYS` in `src/backup.ts`.
- **Fix:** add it, and let restore accept older backups that lack it.
- **Test:** the round-trip test from Batch 0.
- **Effort:** S.

### 11. Two unnamed gyms merge into one on every launch (S1)

- **Cause:** `loadState` in `src/store.ts` removes gyms with the same name, and onboarding names every unnamed gym "My gym".
- **Fix:** treat gyms as duplicates only when both name and location match (within about 50 m), and give a new unnamed gym a numbered name ("My gym 2").
- **Files:** `src/store.ts`, `src/places.tsx`, `src/onboardFlow.tsx`.
- **Test:** unit test of `loadState`.
- **Effort:** S.

### 12. Undo can remove more than one drink (S2)

- **Cause:** `undoLast` in `src/water.ts` removes every drink with the same time and size.
- **Fix:** remove only the last drink, by position.
- **Effort:** S.

### 13. IDs made from `Date.now()` can collide (S3)

- **Fix:** one `newId(prefix)` helper with a counter and a random part, used for meals, gyms and slots.
- **Files:** new `src/id.ts`, `src/foodScreens.tsx`, `src/places.tsx`, `src/onboardFlow.tsx`, `src/mealScreens.tsx`.
- **Effort:** S.

### 14. Food kept 30 days, drinks 14 days (new)

- **Cause:** `src/food.ts` and `src/water.ts` drop older items on every save.
- **Fix:** depends on [decision 6](#decisions). The suggested default keeps both for a year.
- **Effort:** S.

## Batch 3: Wrong workout and body numbers

| Issue | Cause | Fix | Files | Effort |
|---|---|---|---|---|
| Weights shown in kg when lb is chosen | Some screens print kg directly | Use the unit helpers in `src/bodyExtraCore.ts` wherever a weight is shown or typed | `src/bodyScreens.tsx`, `src/goalScreens.tsx` | M |
| "Last: 12" offered as kilograms | Reps-only sets are parsed as a weight | Offer "Last" only from sets that had a weight; show reps as reps | `src/workoutParts.tsx`, `src/workoutScreen.tsx` | S |
| "Hanging knee raise" gets a hold timer | `isTimed` matches "hang" in any name | Match whole phrases ("dead hang", "hang hold") and test a list of names | `src/timerCore.ts` | S |
| Daylight-saving drift | Dates stepped by fixed 24-hour blocks | One `addDays(date, n)` helper on calendar days; replace every `now - i * DAY` | `src/foodCore.ts`, `src/progressCore.ts`, `src/reviewCore.ts`, `src/formCore.ts` | M |
| Form score stops after 400 days | Fixed loop guard | Start from the later of the first entry and about 2 years ago, with no fixed guard | `src/formCore.ts` | S |
| Starter walk goal can drop | Recomputed from a trimmed log | Save the highest minutes reached and never go below it | `src/starterCore.ts` | S |
| Plan update resets tuning | "Update my plan" rebuilds from scratch | Keep easy-week state, dismissed changes and moved days when what they refer to still exists | `src/planScreens.tsx`, `src/plan.ts` | M |
| Fallback weight of 70 kg | `verdictFor` assumes 70 kg | Show "Add your weight" instead of a verdict | `src/targetCore.ts`, `src/targetScreens.tsx` | S |

**Done in the Batch 3 PR:** all eight rows (`src/dateCore.ts` with `addDays`, the unit helper `wText`, `keepTune`, `needsWeight`, the starter `bestMin`). Units now reach the Goals, Commit, Body landing and skip-screen text. Weight on the older Starter and meal screens, and the workout finish stepper, still show kg. `tests/numbers.test.ts` runs in a daylight-saving time zone.

**Test:** unit tests for each core change, including a date range across a daylight-saving change; then one pass through Log, Body and Goals on a phone set to lb.

## Batch 4: Health Connect, reminders and challenges

| Issue | Fix | Files | Effort |
|---|---|---|---|
| Day challenges never settle on their own | The challenge effect in `App.tsx` returns early when there is no main challenge; run `reconcile` when either the main or the day challenge is set | `App.tsx` | S |
| Runs don't count for challenges | Count runs for "back again" and consistency challenges; keep lifting challenges gym-only ([decision 7](#decisions)) | `src/challengeCore.ts` | S |
| Water reminder before the start hour; repeats on the next slot | Never schedule before `startHour`; skip a repeat that lands on or past the next reminder | `src/waterCore.ts` | S |
| Nag text built when scheduled | Avoid time-relative words in scheduled text, or build the text when it fires | `src/motivation.ts` | S |
| Heart-rate-only access ignored | Treat heart rate as a valid reason to read | `src/health.ts` | S |
| Reads not paged | Follow the page token until done, for sleep and weight | `src/health.ts` | S |
| Wrong "only a short run" message | Use the unused `isShortRun`, within the same 20-hour window | `src/health.ts`, `src/healthCore.ts` | S |
| `hasHealthAccess` and `connectHealth` disagree | Both check read access | `src/health.ts` | S |

**Test:** unit tests for `planReminders` and `reconcile`. Health Connect needs a phone: allow heart rate only, sync a long run older than 20 hours, and check the messages.

**Done in the Batch 4 PR:** all seven rows. Nag text is now built for the time it fires (`messageFor(level, s, at)`). Health Connect reads follow page tokens (`readAllPages`), heart-rate-only access is enough, and one `hasReadAccess` check is used by both the check and the permission request. Tests are in `tests/batch4.test.ts`. **Phone test:** allow heart rate only and open Health; sync a run older than 20 hours and ask for today's run (it should say none found); log a drink at 6 AM with a 9 AM start and look at the next reminder.

## Batch 5: Cleanup

- **Verify flow:** remove `src/verifyCore.ts`, `src/verifyScreen.tsx`, `beginVerify`, `finishVerify`, the `verifying` phase, the steps-polling effect and `state.verifyWorkout` ([decision 5](#decisions)). It stays in git history.
- **Unused code:** old onboarding (`src/onboarding.tsx`), the drawn and 3D figures (`src/figure/poses.ts`, `tempo.ts`, `equipment.ts`, `DrawnMuscleMap`, `src/figure3d/`), the old food screens and the `mealTimes` route, and the unused imports and exports listed in [Known issues](known-issues.md#dead-code). Keep `MuscleMap`, which five screens use.
- **Remove `expo-gl` and `three`:** a smaller APK. This is a native change, so bump `version` in `app.json` as [Development](development.md) describes; it reaches phones only with a new APK.
- **Stale comments**, `tools/body/README_glb.md`, and **`AGENTS.md`**, which tells agents to use Expo Router routes that don't exist.
- **Privacy text:** mention the update server the app contacts, and send the USDA key in a header instead of the URL.
- **Test:** type-check, tests, then open every main screen once on a phone.
- **Effort:** M to L, mostly careful deleting.

**Done in the Batch 5 PR:** the verify flow (and `verify`, `verifyWorkout` in the saved state), old onboarding, the drawn and 3D figures, the old food screens and the `mealTimes` route, the unused exports, `expo-gl` and `three` (`version` is now 0.7.0), stale comments, `tools/body/README_glb.md`, `AGENTS.md`, the privacy text and the USDA header. **Needs a new APK:** `expo-gl` was native code, so phones get this only with a new build. Open every main screen once on a phone.

## Later, with the roadmap foundation

These are real but bigger. Each is safer once Batches 0 to 2 are in.

- Split `App.tsx` (about 1,100 lines) and `src/screens.tsx` (about 1,300).
- A schema version and migration step for saved data.
- More than one workout per day, which changes how sessions are stored.
- Storage writes inside `setState` updaters, and background-save coverage for new writers.
- Moving weight out of the water store.
- Saving the generated plan, so a change to `makePlan` doesn't silently change existing plans.
- **Signing key:** release APKs are signed with the debug key. Switching later means every user reinstalls, so decide before more people install.

## Decisions

None of these are decided yet. The suggested default is what the plan assumes.

| # | Choice | Suggested default | Decided |
|---|---|---|---|
| 1 | Should a missed day count differently from a skip? | Yes: save it as `missed`, shown in its own colour. It resets the streak, like a skip. | Yes (Batch 1) |
| 2 | Cap excuses now? | No. Leave it to the fair streaks spec. | Yes: no cap (Batch 1) |
| 3 | Gym-day check-in with no gym saved | Offer to save the current spot as the gym, then check in. | Yes (Batch 1) |
| 4 | The "Days in a row" stepper in Settings | Remove it. | Yes (Batch 1) |
| 5 | The unused 20-minute verify flow | Remove it. | Yes (Batch 5) |
| 6 | How long to keep data | Keep check-ins and workouts forever; keep food and drinks for 1 year. | Yes (Batch 2) |
| 7 | Do runs count for challenges? | Yes for showing-up challenges, no for lifting challenges. | Yes (Batch 4) |
| 8 | Over-the-air update on every merge | Keep it, but only after tests pass. | Yes (Batch 0) |
| 9 | Order of batches | 0 to 5, each its own pull request. | Yes |

## How each batch would land

One branch and pull request per batch, with its tests in the same PR. Type-check and tests run before the PR opens, and the PR says plainly what could not be checked on a phone. Update the matching docs page in the same PR, as [the docs README](README.md#keeping-these-docs-true) asks.
