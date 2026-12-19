# Features

This page lists what a user can do in IRRITATOR today, grouped by area. Each section names the main files so you can find the code. For saved data see [Data model](data-model.md); for the alarm's timing rules see [Alarm and check-in](alarm-and-checkin.md).

The app has three tabs while no alarm is in progress: **Today**, **Progress** and **Settings**. While an alarm is in progress, the alarm screens take over the whole app.

## 1. First-run setup (onboarding)

Files: `src/onboardFlow.tsx`, `src/onboardCore.ts`

An 8-step flow, shown until `state.onboarded` is true:

1. **What you do:** gym, run or both. "I do not work out yet" switches on the Starter walking program instead.
2. **Goal:** a "look" card, weight, height, age and sex.
3. **Health flags:** eating disorder, diabetes, GLP-1 medication, heart, thyroid, liver, cholesterol. An eating-disorder answer hides weight, food targets and fasting.
4. **Training:** days, minutes per session and experience.
5. **Plan and alarm time:** shows the generated plan and an alarm time you can shift by 15 minutes. "Use this as my schedule" applies the plan's days to the alarm.
6. **Gym:** current location or an address, check-in radius (50, 100 or 200 m), travel time, or "I only run".
7. **Permissions:** notifications, location and battery settings.
8. **You are set:** "Turn alarm on" schedules the first alarm and marks setup done.

The goal, days, plan and gym steps can be skipped. Run-only users skip the gym step.

## 2. The gym alarm (the core feature)

Files: `src/alarm.ts`, `src/phase.ts`, `src/screens.tsx`, `src/motivation.ts`, `src/ringCore.ts`

- **Alarm:** rings over the lock screen at your set time on your chosen weekdays. Each weekday can have its own time and can be a gym day or a run day. Days with the alarm off are rest days.
- **Re-rings:** until you dismiss it, the alarm rings again every 1, 2, 3, 5, 10 or 15 minutes (default 5), for up to 3 hours.
- **Countdown:** dismissing starts a leave-by countdown of 5 to 30 minutes (default 20).
- **Nags:** a message every 5 minutes, quiet before leave-by and loud after it, each stronger than the last.
- **Takeover:** 10 minutes after leave-by a full-screen motivation screen appears.
- **"I'll train later today":** pick a time later today; the countdown and nags restart from there.
- **Skip:** the skip button unlocks after a 30-second wait and a typed reason of at least 3 characters. Skipping resets the streak to 0. The typed reason is not saved (see [Known issues](known-issues.md)).
- **Excuse:** Injured, Sick or Travelling. The day is logged as excused and the streak is kept. There is no limit on excuses.
- **Missed day:** if you have not checked in 2 hours after leave-by (or after leaving home, or after the alarm if it was never dismissed), the open app records the day as skipped and resets the streak.

Full timing rules are in [Alarm and check-in](alarm-and-checkin.md).

## 3. Gym check-in

Files: `src/gym.ts`, `src/geofence.ts`, `src/autoCheckInCore.ts`, `src/places.tsx`, `App.tsx` (`verifiedCheckIn`)

- **Manual check-in:** "I'm at the gym" checks your location against every saved gym (radius plus up to 50 m of GPS accuracy). With "Check my location" off, it works anywhere (a testing mode).
- **Run days:** check-in asks for one line about the run instead of a location. Health Connect is used to look for a recent run.
- **Automatic check-in:** with background location allowed and "auto check-in" on, arriving at a saved gym after the alarm has rung checks you in, starts the gym visit and shows a notification. Run days stay manual.
- **Leaving home:** with a home saved, leaving home during the countdown stops the nags and switches to an "on the way" screen. This works in the background with the geofence, and in the foreground by polling every 15 seconds.
- **Leaving the gym:** ends the gym visit, and reminds you to log your workout if you have not.
- **Places:** add or edit home and your gyms, with a 6-second undo after removing one. Only the first 5 gyms are watched in the background.


## 4. Training plans

Files: `src/planCore.ts`, `src/planEngine.ts`, `src/planScreens.tsx`, `src/plan.ts`, `src/stall.ts`, `src/setBudget.ts`, `src/stretchTag.ts`, `src/weekPlan.tsx`

- **Plan wizard (4 steps):** days and minutes per session (30 to 180); split (auto, full body, upper/lower, push-pull-legs, body part or mix); style (strength, size or fitness) and up to 2 muscles to bring up; experience, equipment (gym, dumbbells or none), joints to avoid, abs and flexibility options.
- **How a plan is built:** about one exercise per 8 minutes (4 to 22 per session), picked from about 150 library exercises. Sets and reps depend on experience, style and goal. Runs are added for lose or maintain goals. The plan is rebuilt from its inputs each time; only the inputs and tuning are saved.
- **The plan adapts:**
  - A lift stuck for 6 or more sessions is swapped for a variation; at 9 or more the rep range changes.
  - An exercise swapped away twice, or skipped 3 times, is dropped.
  - Weekly sets per muscle are nudged to stay in range. "Push harder" adds sets up to weekly targets.
  - Training runs in 4-week blocks with an easy week offered in week 4, and a "Feeling beat up?" button for an easy week now.
  - On app start, if under half the planned sessions were done the plan gets lighter; at 90% or more it gets harder. A weekday you keep missing moves to another day.
- **Plan screen:** a 7-day strip and a day page, an Adjust sheet (change a day's focus, too much / just right / too easy, "something is not working"), an undoable list of automatic changes, and a physique target card.

## 5. Workout logging

Files: `src/workoutScreen.tsx`, `src/workoutParts.tsx`, `src/workoutSheets.tsx`, `src/workoutCore.ts`, `src/workoutFinish.tsx`, `src/workout.ts`, `src/timerCore.ts`, `src/circuitCore.ts`

- **Before you start:** muscle map of the session, share per muscle, and a replace button for each exercise.
- **During the workout:** exercise cards with rows of SET / LAST / KG / REPS / ✓, and a bottom dock showing the current set.
- **Prefilled sets:** weights and reps come from last session plus progression (double progression; 10% cut after 3 stalled sessions).
- **Logging a set:** if the prefilled values are right, one tap on DONE ticks the set and starts the rest timer. Changing weight opens a keypad with −2.5 / +2.5 / +5 and "Last" pills and a plate calculator. Reps change only with − and + buttons.
- **Extras:** supersets, a core circuit of 2 to 3 rounds, warm-up ramps, drop sets, set types, per-exercise notes, add exercises by search, and an effort rating after each exercise.
- **Rest timer:** starts on tick. Length is your per-exercise choice, then your default, then automatic (60 s small muscles, 90 s most, 120 s big lifts, 180 s for 6 reps or fewer). ±15 s, skip, a buzz at the end, and an overtime counter. Holds use a hold timer instead.
- **Water and body weight:** a water strip with sip nudges, and optional weight before and after with a suggested drink amount.
- **Finish screen:** sets, total kg, new records, comparison with last time, a muscle recap and a share card.
- **Import:** paste a Strong or Hevy CSV to bring in past workouts (`src/importCore.ts`).

One workout is stored per calendar day. Only the newest 120 sessions are kept.

## 6. Exercise library and records

Files: `src/exerciseLibrary.tsx`, `src/exerciseScreen.tsx`, `src/exerciseInfo.ts`, `src/prWall.tsx`, `src/prCore.ts`, `src/plateauCore.ts`, `src/figure/RealMap.tsx`

- **Library:** search and filter by muscle.
- **Exercise page:** Summary (muscle map, equipment, next weight, record), History (chart and sessions) and How to (steps and common mistakes; 36 exercises have their own guide, the rest use a guide for their muscle group). "Watch how on YouTube" opens a YouTube search.
- **Sport-only lifts (sport modes, stage 2):** 38 more entries are in the library for search, swaps and logging: barbell strength lifts (back, front, pause and pin squats, deadlift variants, overhead press, close-grip and paused bench, Pendlay row, weighted pull-up and dip) and bodybuilding machines and cables (hack squat, lying leg curl, cable crossover, Meadows row, EZ-bar curl and others). They are tagged, and the plan engine picks them only when a sport mode is on (`PlanInput.sport`), so nobody's general plan changes. 8 have a how-to guide. The records card finds Squat, Bench and Deadlift through `src/liftIdCore.ts`, so "Back squat" and "Deadlift" now fill the Big three.
- **Records wall:** records grouped by muscle with an estimated 1-rep max; records from the last 14 days are marked NEW. Records can be set or removed by hand.
- **Plateau tips:** after 3 or more stalled sessions.
- **Muscle map:** anatomy images tinted by muscle (Z-Anatomy, CC BY-SA). The old animated 2D and 3D figure was removed in Batch 5.

## 7. Starter walking program

Files: `src/starter.ts`, `src/starterCore.ts`, `src/starterScreens.tsx`

For people who do not work out yet. A daily walk timer starts at 5 to 20 minutes and grows 2 minutes per full week, up to 30. When the timer ends, steps from Health Connect must reach 60 per minute if steps are available. "I moved another way" also counts. Reminders at a set time and an hour later. When Starter is on, the Today tab shows the Starter screen.

## 8. Food

Files: `src/food.ts`, `src/foodCore.ts`, `src/mealScreens.tsx`, `src/foodScreens.tsx`, `src/localFoods.ts`, `src/slotCore.ts`

- **What is tracked:** calories and protein only.
- **Logging:** meals go into up to 5 named meal slots. A "Your usual" item logs in one tap; portions change by ±0.5 serving or ±10 g.
- **Sources:** recent meals, saved meals, 35 built-in Nepali and South Asian dishes (offline), and USDA FoodData Central search. Without your own USDA key the shared `DEMO_KEY` is used, which allows about 50 searches a day.
- **Targets:** a calorie estimate (Mifflin-St Jeor) adjusted for your goal (−300, 0 or +250 kcal) and the day (+150 gym, +250 run), never below 1,500 kcal; protein at 1.4 or 1.8 g per kg.
- **Fasting timer:** an 8, 10 or 12-hour eating window with open and close notifications.
- **Meal reminders:** at each meal time and a "Did you eat?" 30 minutes later, skipped if you logged a meal in the hour before.
- Meals older than 30 days are deleted.

## 9. Water

Files: `src/water.ts`, `src/waterCore.ts`, `src/waterScreens.tsx`

- Goal of about 35 ml per kg (2.5 L default), plus 500 ml on gym days and 750 ml on run days.
- Buttons for a full container, half, and undo.
- Reminders on a grid between a start and end hour, with optional repeats every 15 minutes. Each notification has "Drank" and "Half" buttons that log water without opening the app.
- Drinks older than 14 days are deleted.

## 10. Body, targets and goals

Files: `src/bodyCore.ts`, `src/bodyScreens.tsx`, `src/bodyScreens2.tsx`, `src/measureCore.ts`, `src/measureScreen.tsx`, `src/targetCore.ts`, `src/targetScreens.tsx`, `src/checkinCore.ts`, `src/goalCore.ts`, `src/goalScreens.tsx`

- **Weight:** a smoothed trend weight. (Weight is saved in the water store for historical reasons.)
- **Measurements:** waist, chest, hips, arm, thigh and neck, back-dated up to 60 days, with kg/lb and cm/in units.
- **Derived numbers:** body-fat estimate (US Navy method), lean and fat mass, waist-to-height, chest-to-waist, BMI and weekly pace.
- **Screens:** Log today, Compare, a monthly check-in you can share, and weekly weigh-in reminders.
- **Targets:** 12 "look" cards, each with a size in kg and a date, a realism verdict, and "Help me choose" (3 questions).
- **4-week check-in:** compares your real weight pace with what the date needs and offers to move the date, push harder or change the target.
- **Goals:** a goal weight with a capped pace (lose 0.5 kg or gain 0.25 kg a week), milestones and a commit step.

## 11. Health Connect

Files: `src/health.ts`, `src/healthCore.ts`, `src/healthScreens.tsx`

Read only. The app reads exercise sessions, steps, distance, sleep, weight, active calories and heart rate. It uses them for run check-ins, steps today, sleep over the last 9 nights, active calories today, lowest overnight heart rate over 28 days, and heart rate during runs. Weights from Health Connect are copied into the app's weight log for days without an entry. Nothing is written back.

## 12. Sleep

Files: `src/sleep.ts`, `src/sleepCore.ts`

A bedtime reminder at wake time minus your sleep goal (6 to 10 hours). The wake time is either the gym alarm or a fixed time. The Today tab shows last night's sleep against the goal when Health Connect has it.

## 13. Progress, review and achievements

Files: `src/progressScreen.tsx`, `src/progressCore.ts`, `src/reviewCore.ts`, `src/reviewNotify.ts`, `src/achievementsCore.ts`, `src/badgePopup.tsx`

- **Progress:** streak, this week, consistency over 28 days, the last 14 days as cells, strength, body and trophies sections.
- **Weekly review:** every Sunday at 18:00 a notification opens a review of the last 7 days (gym, runs, water, food, weight, sleep) with one good thing and one thing to work on.
- **Achievements:** ladders for days you went, best streak, workouts logged, records and runs, with a popup when a new step is earned.

## 14. Challenges

Files: `src/challengeCore.ts`, `src/challengeScreens.tsx`, `src/challengeStore.ts`, `src/challengeNotify.ts`

Solo challenges offered by the app: weekly challenges in rotation, a 4-week block every 4th week, a 12-week quest after 2 blocks, and day specials on the 1st of the month and on your 30th, 100th and 365th day. Blocks and the quest allow 3 grace days. Progress is worked out from your history, never stored. Finished challenges can be shared as posters. A reminder fires at 17:30 on a challenge's last day when you are 1 or 2 away.

## 15. Sharing

Files: `src/shareCard.tsx`, `src/shareCardCore.ts`, `src/shareArt.tsx`, `src/recordsCardCore.ts`, `src/recordsArt.tsx`

After a workout, make a share card from 6 stats templates and 21 art templates in 9:16, 4:5 or 1:1, with an optional photo. It is saved as a PNG and shared through Android's share sheet.

**Lift records card.** On Progress > Lift records, "Share my records" opens the same photo, swipe and adjust flow with 4 record styles: Top lifts (five heaviest by estimated one-rep max), One lift (a PR badge), Big three (squat, bench and deadlift with a total; only when at least two are found) and Record count. The ↗ button on a lift row opens that lift's card first. Squat, bench and deadlift are matched by name, ignoring a bracketed suffix such as "(Barbell)"; Romanian, front and split variants do not count. The Adjust sheet shows only Date and One-rep estimate for these cards. Exports as `irritator-records-YYYY-MM-DD.png`. Pure logic and tests: `recordsCardCore.ts`, `tests/recordsCard.test.ts`.

## 15b. Food preferences (data only, no screens yet)

What you eat is saved with the food data as `prefs` (diet, meats, allergies, typed dislikes, liked and hidden dishes). Old saves load unchanged with the default (Non-veg, nothing avoided). Rules live in `src/dietCore.ts`: diet, meats, allergies, typed dislikes and hidden dishes are hard rules; a like never overrides them. "Not for me" on a healthy dish keeps it once with an explanation, a second "no" hides it for good. Allergy dishes are never shown, with no question asked. Screens and the menu come in later steps.

The menu draws from `src/menuDishes.ts`: 133 dishes (the 35 in the Add list plus about 100 from South Asian and global kitchens), each with diet, meat, allergens, ingredients, which meal it fits (breakfast, main, snack), a kind (meal, side, snack, drink) and a short "good for you" reason. All numbers are estimates. A test checks the tags against the ingredients (so a dish with peanuts always carries the peanut allergen) and that every diet, with any single allergy, still has enough dishes to build 4 options for each part of the day. The Add list in `localFoods.ts` is unchanged.

The menu engine is `src/menuCore.ts` (pure, tested, no screen yet). `buildDay` returns 4 options for each meal slot, each with servings sized to the slot's share of the day's calories and protein (breakfast 25%, mains 35%, snacks 12%, re-balanced for what is already logged; the slot after a workout gets more and a tag). Options are scored on fit, protein (more weight for building and for after a workout), likes, recent meals (pushed down for 14 days) and variety, with a seeded nudge so Shuffle gives different dishes. Diet, meats, allergies, dislikes and hidden dishes are hard rules. Health answers that hide food numbers hide the whole menu. `buildWeek` plans 7 days so the best pick does not repeat.

## 16. Updates, backup and privacy

Files: `src/updateCore.ts`, `src/updateScreen.tsx`, `src/backup.ts`, `src/backupCore.ts`, `src/backupScreen.tsx`, `src/privacyScreen.tsx`

- **Updates:** the app first checks for an over-the-air JavaScript update (Expo Updates). It then checks this repo's GitHub releases for a newer `build-N` APK, downloads it, and opens Android's installer.
- **Backup:** "Share backup" sends all saved data as text through the share sheet (your USDA key and in-progress alarm fields are left out). Restore by pasting that text; the app checks it, replaces your data and reloads. Body unit and reminder settings are not included.
- **Privacy screen:** explains that data stays on the phone, lists what leaves it (USDA food search, GitHub releases, Android address lookup, YouTube search), why each permission is needed, and a health disclaimer.

Menu engine checks (Dec 2026): dish numbers were compared with USDA FoodData Central and published Nepali and Indian plate data. A main dish is never served above 1.5 plates; a bigger meal gets a side (rotis, rice, idli) added instead. A dish shown in one slot is not shown in another slot the same day. One meal never goes over 60 g protein. All numbers stay estimates.

## 15c. Food is the menu
There is one Food screen. Until you set up "what you eat" it is the plain Food screen with a "Get meal ideas" card. After setup (two steps: diet and meats, then allergies and dislikes) Food shows day chips (Today first, 7 days), the calorie ring with protein, and each meal slot with a "Suggested for you" pick: portion, why it fits, Log this, like and Not for me, "Your usual" with Log it, "Or try" options with Shuffle, and an "Other food" pill. The yellow + on each meal still opens the normal add flow (search, saved meals, custom food), and tapping a logged meal edits it as before. A meal already logged shows green and the rest re-balance. Days ahead show the plan only: no Log buttons, no +, "Log it on the day." "What you eat" is in the ⋯ menu and lists liked and hidden foods. "Not for me" on a healthy dish shows one "Give it one more chance?" sheet; a second tap hides it for good. Anything else is hidden at once with Undo. Log this saves a normal meal with the dish id, so rotation avoids what you ate in the last 14 days. Health answers that hide food also hide the menu and suggestions; Food is then the plain screen.

Training time: the menu uses the time the workout started, otherwise the alarm time for that weekday plus 45 minutes. The meal 30 minutes to 3 hours before gets a "Before workout" tag and is smaller when it is within 90 minutes of the session. The next meal after is tagged "After workout" and gets more protein, more so on heavy days (legs, lower body, full body, long runs, sessions of 75 minutes or more). An early morning session with no meal before it shows a short tip (a banana, toast or dates). Daily calorie targets are unchanged. Sides (rotis, rice) go only with plated mains, never with yoghurt, oats, fruit or semolina bowls.

## 15e. Shopping list
Food has a "Shopping list" card and a row in the ⋯ menu; Today shows a yellow "New month" card in the first week of a month until the list is confirmed. Each month the meal engine plans the month from the diet, allergies, goal, meal slots and training days: a two-week pattern drawn from a small pool of dishes, so about 9 to 12 dishes a month. Half of last month's most-eaten dishes rest (unless liked) and dishes the person dropped stay off, so no two months match. The person sees what changed, taps "Looks good", then gets two kinds of list: Monthly staples (rice, flour, pulses, oil) and Weekly fresh food (week chips). Amounts are estimates rounded up to buyable sizes. Each line can be ticked, set to "at home", removed or given its own amount; own items can be added; Share sends plain text. "This month's dishes" lets the person swap, drop (with Undo) or add a dish. Health answers that hide food also hide the list. No calories appear on the list. Allergy and diet rules are never broken: a test checks every ingredient against its dish's tags. Data: `src/shopData.ts` (ingredients), `src/shopCore.ts` (rules), `src/shop.ts` (storage), `src/shopScreens.tsx`. Amounts show in pounds, ounces, quarts and fluid ounces when the weight unit in Progress settings is lb (the + and - buttons step by pounds, quarter pounds and pints). A switch on the list screen, off by default, sends a notification at 9:00 on the 1st of each month (the next three are scheduled) that opens the list.

## 15f. Sport modes
Files: `src/sportCore.ts`, `src/sport.ts`, `src/sportScreens.tsx`, `src/bbCore.ts`, `src/liftIdCore.ts`

On the Training plan screen, a "Train for a sport" row opens the sport picker. Today only **Bodybuilding** is on; powerlifting, running, CrossFit-style and combat sports show as SOON. Choosing it shows what changes, then "Turn on bodybuilding". "Just general fitness" turns it off; logs are kept.

- **Saved:** the profile in `irritator.sport.v1`, and `PlanInput.sport = { id }`, which also unlocks the sport-only library entries and sets the style to size.
- **Each four-week block counts down effort:** 3 reps left, 2, 1, then the easy week. The plan screen shows it under the week bar, and "Why this plan" explains it.
- **Set ramp:** week 2 adds one set to the first exercise of each muscle, week 3 to the first two (never past five sets). Holds, abs, forearms and stretches are left alone. The easy week and gentle plans (new lifters, under 18, heart condition) skip it.
- **Not built yet:** the soreness check, a twice-a-week floor for every muscle, and the other four sports (see the sport modes plan in the Project).
- Anyone without a sport gets the same plan as before (checked on 1,296 sample plans).
- **Strength engine (powerlifting, built but not switched on yet):** `src/rpeCore.ts` (effort to share of max: `1 / (1 + (reps + 10 - effort) / 30)`), `src/plCore.ts`. When a powerlifting profile exists and is not track only, suggested weights for the main lifts (squat, bench, deadlift, press, front squat) follow it, through `suggestFor`. **Linear** (new lifters): every rep done adds 5 kg (lower body) or 2.5 kg (upper); two sessions with missed reps cut 10%. **Effort-based** (everyone else): the top set aims for effort 8 using the average max of the last two sessions, rising at most 5% (lower) or 2.5% (upper) a session and falling at most 10%; the other sets drop back 10%. A set with no effort logged counts as the target. Other exercises and people without the mode use the general rule. The picker still lists powerlifting as SOON; the 3-week wave, plan templates and effort buttons come next.

**Powerlifting (built, track-only switch included).** Pick it in Train for a sport. Setup asks experience, how to progress (Recommended / Add every session / By effort), best squat, bench and deadlift (prefilled from your logs of the last 90 days, or typed), and "My coach has a plan" (track only, no weight changes). On the workout screen the main lifts show a 6 to 10 effort row for the top set and an e1RM line; the 3-level effort card is skipped for them. "My lifts" (Train screen, powerlifting only) shows estimated max, training max (90%) and the estimated total. A typed number counts until a newer logged set beats it. No max tests, no weight-class or DOTS numbers. Logic: `liftsCore.ts`, `plCore.ts`, `rpeCore.ts`; screens: `plScreens.tsx`.

## 15d. Weights that exist
Suggested weights move in 2.5 kg steps from 10 kg up and 0.5 kg below, so 16.25 kg never shows. Whole and half kilos you logged are kept; anything else is snapped (halfway goes to the lighter weight).

**Running (built, logging first).** Pick it in Train for a sport. Your plan stays as it is. "My runs" (Train screen, running only) shows km per week for 8 weeks, a cautious next-run hint, shoe distance and recent runs. "Log a run" takes type, distance, time (minutes or mm:ss), effort 1 to 10 and shoes, or fills in from Health Connect (reuses `findRecentRun`). A run more than 10% longer than your longest in 30 days shows a warning. Logic: `runCore.ts`, `sportLogCore.ts`, `loadCore.ts`; screens: `runScreens.tsx`. A running plan with weekly progression is not built yet (see the run trainer plan).

**Round timer (built).** Train for a sport > Round timer (no sport needed). Presets: Boxing 6 × 3:00 / 1:00, Muay Thai 5 × 3:00 / 1:00, MMA 3 × 5:00 / 1:00, BJJ 6 × 5:00 / 1:00, Tabata 8 × 0:20 / 0:10, EMOM 10 × 1:00, or change round, rest and rounds. A 10 second get-ready, a buzz at each change, a notification scheduled for every bell on the `irritator-hold-timer` channel (rings when locked), screen kept awake, pause and resume. The clock is a start time plus seconds used, so nothing drifts. On finish you can save it to the sport log as a conditioning session with effort. Logic: `roundTimerCore.ts`; screen: `roundTimerScreen.tsx`.

**Combat sports (built, track only).** Setup: style, class days, sparring (none, light, hard), "Also lift" (suggests days away from hard sparring). The coach or class sets sessions; the app never changes them. "My training": mat hours per week for 8 weeks, rounds and hard rounds, session-RPE load against the 4-week average (a trend, no alarms), belts and gradings, recent sessions. "Log a session": type, minutes, rounds, hard, effort, technique tags. After sparring, rolling or a hard session it asks: any headache, dizziness, blurry vision or feeling off? A yes sets `safety.headFlagAt`, shows a notice (stop sparring, see a doctor), and hides the "hard" switch until "A doctor cleared me" is tapped. Round timer is linked. Logic: `combatCore.ts`; screens: `combatScreens.tsx`.

**CrossFit-style (built, log first).** Setup: level, equipment, and "Write workouts for me" (off by default: a box or coach programs and the app only tracks). "My WODs": benchmark cards (Fran, Cindy, Helen, Diane, Grace, Karen, Annie, Mary, Chelsea) with last result and Rx best (scaled results never count as the Rx best), and recent WODs. "Log a WOD": pick a benchmark or type movements one per line, format (AMRAP, for time, EMOM, intervals, strength), score (time, rounds + reps, reps, kg), Rx or scaled, effort; "Same as my last one" copies the previous. About 35 movements with kit, skill level and a scaled version for every advanced one. Logic: `wodCore.ts`; screens: `wodScreens.tsx`.

**CrossFit-style workout writer (built).** With "Write workouts for me" on, My WODs shows "Today's workout": AMRAP, rounds for time or EMOM from a seeded pick, so the same day gives the same workout. Guards: beginners get basic movements only; under 18 or a heart condition never get advanced movements, shorter caps and fewer reps; only movements for kit you own; movements from the last 2 days rest; no loads prescribed (light to moderate, twice the reps you need); a scaled version for each hard movement. "Log my result" opens the log pre-filled. Logic: `wodGenCore.ts`.
