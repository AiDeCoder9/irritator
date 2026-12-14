# Roadmap

This is the build order from the gap review (December 2026), which compared IRRITATOR with Hevy, Strong, Fitbod, Jefit, Ladder, MacroFactor, WHOOP, GymRats, Forfeit, Gym Bet and Alarmy. The short version: no leading workout logger forces you to go to the gym, and no accountability app has a real logger. IRRITATOR has both, so the top picks make the alarm fairer and more social before closing the gaps users expect from any fitness app.

**Effort:** Small is days, Medium is one to two weeks, Large needs native code, a server or payments.

| # | Pick | Type | Effort | Spec |
|---|---|---|---|---|
| 0 | Foundation pass | Enabler | Small to medium | Below |
| 1 | Fair streaks | Sets IRRITATOR apart | Small to medium | [Full spec](specs/01-fair-streaks.md) |
| 2 | Shrink, don't skip | Sets apart | Medium | [Full spec](specs/02-shrink-dont-skip.md) |
| 3 | Accountability buddy | Sets apart | Small | [Full spec](specs/03-accountability-buddy.md) |
| 4 | Write workouts to Health Connect | Expected | Small | Below |
| 5 | Safe data (Android backup and Google Drive) | Expected | Medium | Below |
| 6 | Barcode scan and full macros | Expected | Medium | Below |
| 7 | Faster logging and programs as written | Expected | Medium | Below |
| 8 | Stronger proof and easier gym setup | Sets apart | Medium | Below |
| 9 | Recovery-aware nags | Sets apart | Medium | Below |
| 10 | Wear OS app | Expected for loggers | Large | Below |
| 11 | Friends and group challenges | Sets apart | Large | Below |
| 12 | Money or charity stakes | Sets apart | Large | Below |
| 13 | AI photo food logging and an AI coach | Expected in nutrition | Large | Below |
| 14 | iPhone | Reach | Large | Below |

Each short spec below follows the same pattern: problem, what the user sees, where it goes in the code, data changes, edge cases, effort. Specs 1 to 3 have their own pages with more detail.

---

## 0. Foundation

**Problem:** every pick below touches `App.tsx` (about 1,100 lines) or `src/screens.tsx` (about 1,300 lines), and the functions they change most (`phaseOf`, `isMissed`, `checkIn`, `skipToday`, `excuseToday`) have no tests. CI never runs the tests that do exist.

**Work:**

1. Add a `test` script and a runner (for example `tsx`) to `package.json`, and a CI step that runs every `tests/*.test.ts`.
2. Add tests for `src/phase.ts` and the streak paths in `src/alarm.ts` (the notification calls can be stubbed, or the streak logic can move to a pure module as spec 1 proposes).
3. Split `App.tsx`: move the alarm handlers into a hook (`useAlarm`), the route table into its own file, and each tab into its own screen file. Keep the hand-written router for now; a move to Expo Router is a separate decision.
4. Fix `AGENTS.md` so it describes the routing the app actually uses.
5. Remove the dead verify flow, or decide to restore it (see [Known issues](known-issues.md)).

**Effort:** small to medium. Do items 1 and 2 before spec 1; item 3 can happen gradually.

---

## 4. Write workouts to Health Connect

**Problem:** IRRITATOR only reads from Health Connect. A workout logged here never reaches Google Fit, Samsung Health or a watch app, so users double-log or lose credit there.

**User behaviour:** a toggle on the Health screen, "Send my workouts to Health Connect". When a workout is finished, an exercise session (type strength training, start and end time, title) is written. Weight entries logged in the app can also be written. Nothing is written without the toggle.

**Code:** `src/health.ts` (new `writeSession`, `writeWeight`), called where a workout is finished (the `go` handler that calls `finish` in `src/workoutScreen.tsx`) and from weight logging in `src/bodyScreens.tsx`. `app.json`: add `android.permission.health.WRITE_EXERCISE` and `WRITE_WEIGHT`, which needs a new APK.

**Data:** `Workouts.sessions[date].hcId?: string` to avoid writing twice and to update an edited session. A flag in state for the toggle.

**Edge cases:** do not write sessions that came from Health Connect (runs) or a Strong/Hevy import; a workout edited after finishing should update the same record; avoid writing a weight that was copied in from Health Connect by `mergeWeights` (it would echo back).

**Effort:** small.

---

## 5. Safe data

**Problem:** a lost or reset phone loses the streak and every log unless the user remembered to share a text backup.

**User behaviour:**

1. Confirm that Android's own backup (Auto Backup to Google Drive) includes the SQLite file used by `expo-sqlite/kv-store`, and that a restore on a new phone brings the data back. Document the result.
2. Add a one-tap **Back up to a file** that saves the same JSON as a file (with the Storage Access Framework or the share sheet), and a weekly reminder.
3. Later, an optional "Back up to Google Drive" with Google sign-in, writing the file to the app's own Drive folder.

**Code:** `src/backup.ts`, `src/backupCore.ts`, `src/backupScreen.tsx`; `app.json` for any backup rules. Fix the gap first: `irritator.bodyprefs.v1` is not backed up.

**Data:** `lastBackupAt` in state, for the reminder. Bump `BACKUP_VERSION` only if the format changes incompatibly.

**Edge cases:** restoring on a phone with a different APK signing key works for data but the alarm permissions must be granted again; restore must keep clearing in-progress alarm fields; large workout histories should still fit (text backup size is not limited today).

**Effort:** medium.

---

## 6. Food: barcode scan and full macros

**Problem:** food tracks calories and protein only, and there is no barcode scanner, which every leading nutrition app has.

**User behaviour:** a **Scan** button on Add food opens the camera; a recognised barcode fills name, serving size and nutrients from Open Food Facts (free, no key). Meals then show carbs, fat and fibre next to calories and protein; targets add simple carb and fat ranges.

**Code:** camera scanning with `expo-camera` barcode scanning (needs a new APK and a camera permission line in `app.json`); a new `src/offCore.ts` to map Open Food Facts fields; `src/foodCore.ts` (meal and saved types, targets), `src/mealScreens.tsx`, `src/food.ts`. Add `world.openfoodfacts.org` to the privacy screen.

**Data:** add optional `carbs`, `fat`, `fibre` (grams) and `barcode` to `Meal` and `Saved`. Old meals simply have none. Consider caching scanned products in a new key, and add it to backup.

**Edge cases:** products with missing nutrients; values per 100 g vs per serving; regional products not in the database (fall back to manual entry); the eating-disorder flag must hide numbers the same way it hides calories today.

**Effort:** medium.

---

## 7. Faster logging and programs as written

**Problem:** "too many taps" is the top complaint across workout loggers, and lifters want to run popular programs (5/3/1, GZCLP, nSuns, PPL) exactly as written.

**Today:** a set with the right prefilled values takes 1 tap. Changing a weight opens a keypad sheet; reps change only with − and + buttons, one at a time. See [Features](features.md#5-workout-logging).

**User behaviour:**

1. Reps get the same keypad as weight, and the edit sheet opens with the field you tapped already focused.
2. A **Same as last set** swipe or long-press on the dock ticks the next set with the previous set's values.
3. Aim: any set logged in 2 to 3 seconds.
4. A **Programs** list in the plan wizard: pick 5/3/1, GZCLP or PPL, enter training maxes, and the plan follows the program's sets, reps and progression instead of the generator.

**Code:** `src/workoutParts.tsx` (`EditSheet`), `src/workoutScreen.tsx` (dock), `src/workoutCore.ts` (`editSet`, `toggleSetOk`); programs as a new `src/programs.ts` that produces the same `Plan` shape as `makePlan`, selected in `src/planScreens.tsx`.

**Data:** `PlanInput.program?: { id: string; trainingMax: Record<string, number> }`. Fixed programs must turn off the plan engine's automatic swaps.

**Edge cases:** the "Last: 12" bug (reps parsed as kilograms) should be fixed in the same change; timed sets; supersets and circuits; plate rounding for program percentages.

**Effort:** medium (faster logging alone is small).

---

## 8. Stronger proof and easier gym setup

**Problem:** setting up a gym needs your current location or a typed address, and GPS indoors can miss, which can lead to false "you skipped" nags.

**User behaviour:** pick your gym from a map of nearby gyms; if GPS fails at check-in, offer a **QR code at the gym** (print one from the app and stick it near your locker) or a photo check-in.

**Code:** `src/places.tsx`, `src/gym.ts` (`checkAtGym`), `src/onboardFlow.tsx`; a map needs a maps library or a static map image, and nearby search needs a places API (which means a key and a network call to note on the privacy screen). QR scanning reuses the camera from pick 6.

**Data:** `Gym.qr?: string` (a random code made by the app).

**Edge cases:** QR codes can be photographed and reused at home, so treat QR as a fallback after a GPS miss, not a replacement; never upload photos.

**Effort:** medium.

---

## 9. Recovery-aware nags

**Problem:** the alarm pushes the same way after 4 hours of sleep as after 8.

**User behaviour:** after a short night or a high resting heart rate (both already read from Health Connect), the nags soften and the app suggests the 15-minute session from spec 2. After a good night they can push harder. A line on the ringing screen says why: "You slept 5 h. Lighter push today."

**Code:** `src/motivation.ts` (ladder choice), `src/alarm.ts` (`scheduleNags` builds text when dismissed, so it can read the night's data then), `src/health.ts` and `src/restDay.ts` (which already compares resting heart rate), `src/planEngine.ts` for a lighter session.

**Data:** none required; optionally log which mode was used in the day entry.

**Edge cases:** no Health Connect access (behave as today); a nap or split sleep; never let recovery data cancel the alarm by itself.

**Effort:** medium. Builds on spec 2.

---

## 10. Wear OS app

**Problem:** Hevy's Wear OS app is a common reason lifters choose it. IRRITATOR's alarm would also be stronger on the wrist.

**User behaviour:** the alarm and nags on the watch; check in and log sets from the watch; rest timer on the wrist.

**Code:** a separate Wear OS module in Kotlin (Expo does not build Wear apps), with the Wearable Data Layer to talk to the phone app, and a config plugin to add it to the build. CI must build two APKs or an app bundle.

**Edge cases:** the phone app owns all data; the watch is a view and a remote. Handle the watch being out of range.

**Effort:** large.

---

## 11. Friends and group challenges

**Problem:** challenges are solo. Group challenges are the main growth loop in GymRats and Ladder teams.

**User behaviour:** invite friends, join a challenge together, see a team score and a simple feed of check-ins.

**Code:** `src/challengeCore.ts` already computes progress from history; a backend would store groups and share check-ins. This ends the "no server of ours" promise, so the privacy screen and the data model change a lot.

**Edge cases:** accounts, moderation, deleting data, minors.

**Effort:** large. Spec 3 is the no-server first step.

---

## 12. Money or charity stakes

**Problem:** research (Royer, Stehr and Sydnor, 2015) found that people who put their own money at stake kept going to the gym longer, though few people opt in.

**User behaviour:** pledge an amount per missed session; missed sessions send the money to a charity.

**Code:** payments, a server to hold pledges, and Google Play's real-money rules. Needs the proof from pick 8 to be trusted.

**Effort:** large; after a Play Store release.

---

## 13. AI photo food logging and an AI coach

**Problem:** photo logging is now expected in nutrition apps.

**User behaviour:** take a photo of a meal and get an estimate to confirm; ask a coach questions about your training.

**Code:** a paid AI service called from a server that holds the key, so the key never ships in the APK. Conflicts with the no-server privacy promise; needs a clear opt-in.

**Effort:** large.

---

## 14. iPhone

**Problem:** the app is Android only in practice.

**Blockers:** iOS does not allow an app to ring over the lock screen like Android's full-screen alarms (iOS 26's AlarmKit is the closest option and would need a native module), there is no Health Connect (HealthKit instead), and sideloading an APK-style updater is not possible.

**Effort:** large; a separate project.

---

## Before a Play Store release

Background location, exact alarms, full-screen intents and `REQUEST_INSTALL_PACKAGES` each need a policy justification on Google Play, and the in-app APK updater is not allowed for Play installs. A real signing key is needed; switching from the debug key forces every current user to reinstall. Plan the key switch, and make sure backup works first (pick 5).
