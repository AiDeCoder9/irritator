# Known issues and tech debt

Found by reading the code at `5465bdb`. None of these were reproduced on a phone. Line numbers are at that commit and will drift. Items are grouped by impact; within a group the most important come first.

How to fix them, in what order, is in the [Fix plan](fix-plan.md). It was checked against `ade95d8`, and every item here still held.

## Affects the alarm, streak or check-in

Batch 1 fixed the rows marked below (none confirmed on a phone yet). Excuses still have no limit, as decided: that waits for the fair streaks spec.

| Issue | Where | Effect |
|---|---|---|
| Missed days are only detected while the app is open | `App.tsx` (missed-day effect), `src/phase.ts` `isMissed` | If the app stays closed across several alarm days, only one `skipped` entry is written when it next opens. The days between have no entry. **Fixed in Batch 1.** |
| A missed day is recorded as `skipped` | `App.tsx` calls `skipToday` | History cannot tell an active skip from a missed day. Fair streaks needs this difference. **Fixed in Batch 1.** |
| The typed skip reason is thrown away | `src/screens.tsx` `TakeoverScreen` (`why` state), `onSkip` takes no argument | The reason gates the button but is never saved. **Fixed in Batch 1.** |
| Excuses have no limit | `src/alarm.ts` `excuseToday` | Excused days keep the streak with no cap, a loophole the gap review flagged. |
| Duplicate gym names are deleted on every load | `src/store.ts` `loadState` | Places and onboarding default an unnamed gym to "My gym", so two unnamed gyms collapse into one on the next launch. **Fixed in Batch 2.** |
| Check-in passes anywhere when no gym is saved | `src/gym.ts` `checkAtGym` | The gym step in onboarding can be skipped, after which a gym day can be checked in from anywhere. **Fixed in Batch 1.** |
| The Log button can disappear after closing the cleared screen | `src/alarm.ts` `closeToday` sets `checkedInAt` to null; `App.tsx` `checkedInToday` reads it | Contradicts the comment above `checkedInToday`. Needs a check on a phone. **Fixed in Batch 1.** |
| `topUpRings` does not run on app start | Only `RingingScreen` mount and the snooze setting call it | After a reboot, re-rings may not be re-queued until the ringing screen is opened. **Fixed in Batch 1.** |
| The 20-minute verification is dead code | `src/verifyCore.ts`, `src/verifyScreen.tsx`, `beginVerify`, the `verifying` phase, `state.verifyWorkout` | Unreachable. The gap review and old comments describe it as live. Remove it, or bring it back on purpose. **Removed in Batch 5.** |
| Streak can be edited directly | `src/screens.tsx` Settings "Days in a row" stepper | Edits `streak` without touching `bestStreak` or history. **Fixed in Batch 1.** |
| Nag text uses `Date.now()` | `src/motivation.ts` `messageFor` | Text is built when scheduled, so time-relative wording can be off. **Fixed in Batch 4.** |

## Data loss or wrong numbers

Batch 2 fixed the rows marked below (not tested on a phone). One workout per day is still open: it needs a change to how sessions are stored.

| Issue | Where | Effect |
|---|---|---|
| History keeps only 120 days | `src/progressCore.ts` `addEntry` | All-time counts (badges, "went 100 times") can drop and then re-announce a badge. **Fixed in Batch 2.** |
| Workouts keep only 120 sessions | `src/workoutCore.ts` `finish` | The comment says "about four months"; at 3 sessions a week it is about 9 months. Older history silently disappears from charts and stall detection. **Fixed in Batch 2.** |
| One workout per day | `Workouts.sessions` keyed by date | A second workout on the same day merges into the first. |
| Body preferences are not backed up | `src/backup.ts` | Units, weigh-in reminder and check-in history are lost on restore. **Fixed in Batch 2.** |
| `undoLast` can remove more than one drink | `src/water.ts` | Removes every drink with the same time and size. **Fixed in Batch 2.** |
| Water reminder before the start hour | `src/waterCore.ts` (around line 130) | After an early drink, the next reminder can fall before `startHour`. Repeats can also land on the next grid slot. **Fixed in Batch 4.** |
| Heart-rate-only Health Connect access is ignored | `src/health.ts` `readHealthData` | Returns null unless sleep, weight or calories are allowed. **Fixed in Batch 4.** |
| Health Connect reads are not paged | `src/health.ts` (`pageSize: 100`) | Heavy sleep or weight data is cut off silently. **Fixed in Batch 4.** |
| "Only a short run was found" message can be wrong | `src/health.ts` `findRecentRun` | Matches any run in 24 h, even a long run older than 20 h. `isShortRun` in `src/healthCore.ts` is unused. **Fixed in Batch 4.** |
| `hasHealthAccess` and `connectHealth` disagree | `src/health.ts` | One checks the access type, the other does not. **Fixed in Batch 4.** |
| "Hanging knee raise" counts as a timed hold | `src/timerCore.ts` `isTimed` (`/hang/`) | Loses weight suggestions and gets a hold timer. **Fixed in Batch 3.** |
| "Last: 12" offered as kilograms | `src/workoutParts.tsx`, `src/workoutScreen.tsx` | When last time had reps only, the reps are parsed as a weight. **Fixed in Batch 3.** |
| Weights shown in kg when lb is chosen | `src/bodyScreens.tsx`, `src/goalScreens.tsx` | Several screens ignore the unit setting. **Fixed in Batch 3.** |
| Daylight-saving drift | `src/foodCore.ts`, `src/progressCore.ts` `lastDays` and `statsOf`, `src/reviewCore.ts` | Stepping by fixed 24-hour blocks can skip or repeat a date around a clock change. **Fixed in Batch 3.** |
| "Form" score stops after 400 days | `src/formCore.ts` (`guard < 400`) | Long-time users' score stops updating. **Fixed in Batch 3.** |
| Starter walk goal can drop | `src/starterCore.ts` | Recomputed from a 120-entry log and `perWeek`, though the comment says it never drops. **Fixed in Batch 3.** |
| Plan update resets tuning | `src/planScreens.tsx` "Update my plan" | Loses easy-week state, dismissed changes and moved days. **Fixed in Batch 3.** |
| Day challenges never settle on their own | `App.tsx` challenge effect returns early when `!chs.c.active` | A lone day special never completes or expires. **Fixed in Batch 4.** |
| Run-only users and challenges | `src/challengeCore.ts` `sessionDays` | Runs are not counted, so "back again" keeps being offered and session challenges cannot be finished with runs. **Fixed in Batch 4.** |
| IDs from `Date.now()` | Meals and other items (`m${Date.now()}`) | Two items made in the same millisecond collide. **Fixed in Batch 2.** |
| Fallback weight of 70 kg | `src/targetCore.ts` `verdictFor` | Silently assumes 70 kg when no weight is set. **Fixed in Batch 3.** |
| Food kept only 30 days, drinks only 14 | `src/food.ts`, `src/water.ts` (save trims by `cutoff`) | Listed in the data model, but rules out any long-term food or water chart. Found while writing the fix plan. **Fixed in Batch 2.** |

## Structure and tech debt

- **`App.tsx` is about 1,100 lines** and holds state, effects, routing and handlers. `src/screens.tsx` is about 1,300 lines. Every feature in the roadmap touches one of them. Splitting them is the first item in the [Roadmap](roadmap.md#0-foundation).
- **No navigation library.** Routing is a hand-written `Route` union with a `parent` map. Deep links and back behaviour are handled by hand.
- **`AGENTS.md` is out of date.** It tells agents to use Expo Router with routes in `src/app/`, which does not exist. Agents following it will add a second routing system. It should describe the actual routing until a migration is decided.
- **The old `README.md`** described the first alarm spike ("Not built yet: gym check-in…"). It is replaced in this change by a short README pointing here.
- **Storage writes inside `setState` updaters** in several hooks (`useWorkouts`, `usePlan`, body preferences, measurements). React may call an updater twice in development.
- **Background save coverage:** only `state` and `workouts` use the outside-save pattern. New background writers must too.
- **No schema versioning.** Each key ends in `.v1`, but loaders merge over defaults and patch old shapes inline. A shared `schemaVersion` and migration step would make bigger changes safer.
- **Weight lives in the water store** (`water.weightKg`, `water.weightLog`). Several screens still say "Add your weight in Water settings".
- **The plan is rebuilt from inputs** on every load, so changing `makePlan` changes existing users' plans without warning.
- **Debug-key signing.** CI signs release APKs with the debug key. Moving to a real key later means every user must uninstall and reinstall (losing data unless they back up), so plan the switch before more people install.

## Tests and CI

- Batch 0 added `npm test` (tsx), `tsconfig.test.json` and CI steps that type-check and run the tests before the over-the-air update. `tests/planEngine.test.ts` was already failing on main and is a listed known failure.
- CI publishes the over-the-air update before anything but the type-check has run, so a merge to `main` reaches installed phones within minutes even if the APK build later fails. Found while writing the fix plan.
- `tests/` is excluded from `tsconfig.json`; `tsconfig.test.json` type-checks them (Batch 0).
- No lint config is committed; `npx expo lint` would set one up.
- `phaseOf`, `isMissed` and the check-in, skip, excuse and close state changes are tested in `tests/streak.test.ts` (Batch 0). The pure logic lives in `src/alarmCore.ts`.

## Dead code

**Removed in Batch 5:** everything in this table. The notes below record what was there.

| What | Where |
|---|---|
| Verify flow | `src/verifyCore.ts` (`STEPS_MIN`, `FALLBACK_AFTER_MIN` unused), `src/verifyScreen.tsx`, `beginVerify`, `finishVerify`, the steps-polling effect in `App.tsx` |
| Old onboarding | `src/onboarding.tsx` |
| Animated figure | `src/figure/Figure.tsx` (`Figure`, `DrawnMuscleMap`), `src/figure/poses.ts`, `tempo.ts`, `equipment.ts`, all of `src/figure3d/` |
| Old food screens | `FoodScreen` and `AddMealScreen` in `src/foodScreens.tsx`; the `mealTimes` route is unreachable |
| Unused imports in `App.tsx` | `sleepLine`, `isActive`, `sleepText`, `beginVerify`, `FoodScreen` |
| Unused exports | `alternativesFor` (`exercisePick.ts`), `checkBudget` (`setBudget.ts`), `nextOccurrence` (`phase.ts`), `planLine` (`onboardCore.ts`), `hasGlyph` (`art.tsx`), `Screen` (`ui.tsx`), `windDownAt` (`sleepCore.ts`) |

## Stale comments and docs

**Fixed in Batch 5.** The comments are corrected and `AGENTS.md` now describes the real app. Comments that cite `claude/irritator-…` files point to docs in the claude.ai Project, not the repo, and stay.

- `src/alarm.ts`: `checkIn` is still called a "Test stand-in until gym check-in exists".
- `src/theme.ts`: `TAKEOVER_AFTER_MIN` and `SKIP_WAIT_SEC` are called "Spike constant".
- `src/store.ts`: the `gyms` comment sits above `bring`; `history` is described as "went or skipped" (excused is missing); `verifyWorkout` mentions 100 steps.
- `index.ts`: says a tap opens the "Sunday review" but handles every route.
- `src/waterCore.ts`: `weightLog` "feeds the progress screen later" (it already does).
- Comments cite `claude/irritator-exercise-sets-research.md` and a meal design doc that are not in the repo.
- `tools/body/README_glb.md` points to `src/figure/Figure3D.tsx`, `src/figure/figure3dAssets.ts` and `assets/models/`, none of which exist.

## Privacy text

**Fixed in Batch 5.** The privacy screen now lists `u.expo.dev`, and the USDA key is sent in an `X-Api-Key` header instead of the address.

The privacy screen says nothing leaves the phone except USDA search, GitHub releases, Android geocoding and YouTube. It does not mention `u.expo.dev`, which the app contacts for over-the-air updates. Also the USDA key is sent in the URL query string.

## Corrections to earlier notes

The [gap review](roadmap.md) was written from an earlier read of the code. Two points in it are not accurate:

- It lists "20-minute and steps verification" as a current check-in feature. That flow was unreachable and was removed in Batch 5.
- It describes the library as having "drawn figures". Only the anatomy muscle map is shown; the drawn and 3D figures were removed in Batch 5.
