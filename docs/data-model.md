# Data model and on-phone storage

All data lives on the phone in `expo-sqlite/kv-store`, a key-value store in a SQLite file. Each key holds one JSON string. Reads and writes are synchronous (`getItemSync`, `setItemSync`). Nothing is synced to a server.

## Keys

| Key | Loaded and saved in | Type | Backed up? |
|---|---|---|---|
| `irritator.state.v1` | `src/store.ts` | `State` | Yes (alarm-in-progress fields cleared on restore) |
| `irritator.workouts.v1` | `src/workout.ts` | `Workouts` (`src/workoutCore.ts`) | Yes |
| `irritator.plan.v1` | `src/plan.ts` | `{ input, tune, madeAt, appliedAt }` | Yes |
| `irritator.food.v1` | `src/food.ts` | `Food` (`src/foodCore.ts`) | Yes, without `fdcKey` |
| `irritator.water.v1` | `src/water.ts` | `Water` (`src/waterCore.ts`) | Yes |
| `irritator.starter.v1` | `src/starter.ts` | `Starter` (`src/starterCore.ts`) | Yes |
| `irritator.measure.v1` | `src/measureStore.ts` | `{ entries }` | Yes |
| `irritator.challenges.v1` | `src/challengeStore.ts` | `Challenges` (`src/challengeCore.ts`) | Yes |
| `irritator.bodyprefs.v1` | `src/bodyPrefs.ts` | `Prefs` (`src/bodyExtraCore.ts`) | Yes |
| `irritator.shop.v1` | `src/shop.ts` | `ShopStore` (`src/shopCore.ts`) | Yes |
| `irritator.sport.v1` | `src/sport.ts` | `SportStore` (`src/sportCore.ts`) | Yes |
| `irritator.sportlog.v1` | `src/sportLog.ts` | `SportLog` (`src/sportLogCore.ts`) | Yes |

Every key ends in `.v1`. There is no shared schema version or migration runner. Instead each loader merges the saved JSON over defaults (`{ ...defaults, ...saved }`) and fixes known old shapes inline. Adding a field with a default is therefore safe; renaming or changing the type of a field needs explicit code in the loader.

## `irritator.state.v1` (`State`)

The main state. Defined in `src/store.ts`.

| Field | Type | Meaning |
|---|---|---|
| `alarmHour`, `alarmMinute` | number | Default alarm time (default 05:00) |
| `dayTimes` | `(number \| null)[7]` | Per-weekday alarm time in minutes after midnight; null uses the default |
| `days` | `boolean[7]` | Weekdays the alarm rings (0 = Sunday) |
| `kinds` | `('gym' \| 'run')[7]` | What each alarm day is |
| `countdownMin` | number | Minutes after dismissing before you must leave (5 to 30, default 20) |
| `snoozeMin` | number | Minutes between re-rings (default 5) |
| `reason` | string | Your own reason, shown on the takeover screen |
| `streak` | number | Days completed in a row |
| `bestStreak` | number | Highest streak reached |
| `alarmAt` | ms \| null | The current or next alarm |
| `dismissedAt` | ms \| null | When the alarm was dismissed. A future value means "train later" |
| `checkedInAt` | ms \| null | When today's check-in happened |
| `leftHomeAt` | ms \| null | When the phone saw you leave home after this alarm |
| `history` | `DayEntry[]` | One entry per day: done, skipped or excused (see below) |
| `gyms` | `Gym[]` | `{ id, label, lat, lng, travelMin }` |
| `activeGymId` | string \| null | The gym you are heading to today |
| `home` | `{ lat, lng, label }` \| null | Used to see you leave home |
| `gymRadius` | number | Check-in distance in metres (default 100) |
| `verifyLocation` | boolean | Off makes "I'm at the gym" work anywhere (testing) |
| `bgLeave` | boolean | Background geofencing on (needs "all the time" location) |
| `autoCheckIn` | boolean | Check in on arriving at a gym (default true; needs `bgLeave`) |
| `bring`, `bringOff` | string, string[] | Your own items to bring, and suggested items you turned off |
| `badgesSeen` | string[] \| null | Achievement steps already announced |
| `onboarded` | boolean | Setup finished |
| `sleep` | `{ enabled, hours, wake? }` | Bedtime reminder settings |
| `reviewNotify` | boolean | Sunday review notification |

### `DayEntry` (in `src/progressCore.ts`)

```ts
type DayEntry = {
  date: string;              // 'YYYY-MM-DD', local date of the alarm (s.alarmAt)
  result: 'done' | 'skipped' | 'excused';
  at: number;                // when the result was recorded
  kind?: 'gym' | 'run';
  note?: string;             // run note or excuse reason
};
```

- `addEntry` keeps one entry per date (a later result replaces an earlier one) and keeps every day (about 100 bytes each).
- There is no `missed` result. A missed day is written as `skipped`. Days when the app was closed for a long time may have no entry at all.
- A skip's typed reason is not stored.

### Migrations in `loadState`

- Old builds saved one gym as flat fields (`gymLat`, `gymLng`, `gymLabel`, `travelMin`). These become `gyms[0]` with id `g1`.
- Gyms with the same label (case-insensitive) are removed on every load, keeping the first. This can delete a real gym if two share a name (see [Known issues](known-issues.md)).

## `irritator.workouts.v1` (`Workouts`)

Defined in `src/workoutCore.ts`.

```ts
type Workouts = {
  sessions: Record<string /* 'YYYY-MM-DD' */, Session>;  // one session per day
  prs: Record<string /* exercise name */, { kg: number; reps: number; date: string }>;
  visit?: { at: number; gymId: string | null; left: boolean } | null;  // today's gym visit
  rest?: Record<string /* exercise name */, number>;    // rest seconds per exercise
  restDefault?: number;                                  // rest seconds for all others
  plates?: { unit: 'kg' | 'lb'; bar: number };
};
type Session = { date; title; exercises: ExLog[]; finishedAt: number | null; newPRs: string[];
                 startedAt?; rounds?; bodyBefore?; bodyAfter?; note? };
type ExLog = { name; dose; planned; done; sets: SetLog[]; circuit?; target?: { kgs; reps?; why };
               swappedFrom?; note?; ss?; effort? };
type SetLog = { reps: number; kg: number; type?: SetType; rpe?: number; ok?: boolean; at?: number };
```

- Finishing a workout keeps every session date. Records are kept too.
- Sessions are keyed by date, so a second workout on the same day merges into the first.
- Exercises are identified by name. Renaming an exercise in the library would split its history and records.

## `irritator.plan.v1`

`{ input: PlanInput, tune: Tune, madeAt: number, appliedAt: number | null }`. The plan itself is **not** stored; `loadPlan` rebuilds it with `makePlan(input, tune)` on every load. This keeps the saved data small but means a code change to `makePlan` changes existing users' plans.

- `PlanInput`: goal, experience, `trainDays` (weekday numbers), equipment, minutes, split, abs, flex, small, avoid, overrides, shuffle, minor, heart, hideWeight, style, priority, push, `sport?` (`{ id }`, set only by a sport mode; unlocks sport-tagged library entries, missing means the general plan), and `target` (the physique target: `{ card, sizeKg, date, startedAt, checkedAt?, foodBefore? }`).
- `Tune`: level (−3 to +2), moved days, feedback, the log of automatic changes, block and deload weeks, dismissed changes.
- Migration: plans from the first version stored a day count; `loadPlan` turns it into weekdays.

## `irritator.food.v1` (`Food`)

```ts
type Food = {
  meals: { id; t; name; kcal; protein: number | null; slot? }[];  // last year only
  saved: { id; name; kcal; protein }[];
  fast: { enabled; openHour; openMinute; eatHours; notify };
  fdcKey: string;            // the user's USDA key, never backed up
  targets: { goal; sex; age; heightCm; restKcal; lastAdjust; goalKg; health[]; healthAsked; commit };
  remind: { enabled; times: number[] };  // minutes after midnight
  slots: MealSlot[] | null;
};
```

Only calories and protein exist. Adding carbs, fat or fibre means new optional fields on meals and saved items (see [Roadmap](roadmap.md) pick 6).

## `irritator.water.v1` (`Water`)

Settings (`enabled`, `customGoalMl`, `container`, `sizeMl`, `startHour`, `endHour`, `intervalMin`, `repeat`, `bumps[7]`, `workoutNudge`, `workoutEveryMin`, `gymSipMl`), `drinks: { t, ml }[]` (last **year** only), `lastFromNotification`, and the body weight: `weightKg` and `weightLog: { t, kg }[]` (kept without limit). Weight living here is historical design debt.

## Other keys

- **`irritator.starter.v1`:** `{ enabled, remindMin, perWeek, startMin, log: { date, minutes, steps, how }[] (last 120), run: { startAt, minutes } | null }`.
- **`irritator.measure.v1`:** `{ entries: Record<'YYYY-MM-DD', Partial<Record<'waist'|'chest'|'hips'|'arm'|'thigh'|'neck', number /* cm */>>> }`, up to 800 days.
- **`irritator.bodyprefs.v1`:** `{ units: { weight, length }, remind: { on, day, hour }, checkins: string[] (last 24) }`.
- **`irritator.shop.v1`:** `{ plans: Record<'YYYY-MM', MonthPlan>, remind: boolean }`, the last 12 months of plans. `remind` is the new-month notification switch (off by default). `MonthPlan = { month, status: 'draft'|'confirmed', createdAt, days: { day, picks: { slot, dish, servings, sides }[] }[], dropped: dishId[], marks: Record<lineKey, { bought?, home?, removed?, qty? }>, custom: { id, name, qty, bought }[], snap: { diet, goal, gymDays, allergens }, resting: dishId[] }`. The list itself is never stored: it is worked out from the days and the amounts in `src/shopData.ts`.
- **`irritator.sport.v1`:** `{ profile: SportProfile | null, event: Competition | null, past: { event, result? }[] (last 10), safety: { headFlagAt, clearedAt } }`. `profile: null` is the default and means the general app, unchanged. `SportProfile = { sport: 'powerlifting'|'bodybuilding'|'running'|'crossfit'|'combat', since, level, trackOnly, alsoLift }` plus one part for its own sport (`pl`, `bb`, `run`, `cf` or `combat`; combat also keeps `belts: {date, rank}[]`, last 30). `event` is competition mode and is only kept when a profile exists. An unknown sport is ignored on load. `safety` is the combat head guard. Nothing reads this key yet (stage 1 of sport modes: storage only).
- **`irritator.sportlog.v1`:** `{ entries: SportEntry[] }`, kept for good (last 5,000), sorted by day then time. Several entries a day. `SportEntry` is a run (`t:'run'`: type, km, sec, optional reps, hr, shoe), a WOD (`t:'wod'`: format, moves, score, rx, benchmark) or a combat session (`t:'combat'`: type, rounds, hard, tags, headSymptoms). Each has `id, date, at, minutes, rpe?, note?, src:'manual'|'hc'`. Session load is `minutes × rpe` (`src/loadCore.ts`; no rating counts as 5). Bad entries are dropped on load. Lifting stays in `irritator.workouts.v1`.
- **`irritator.challenges.v1`:** `{ active: Active | null, day: Active | null, done: Done[], declined: string[], paused: boolean }` where `Active = { id, kind: 'DAY'|'WEEK'|'BLOCK'|'QUEST', startDate, endDate, target, per? }` and `Done = { id, kind, startDate, endDate, doneAt, late? }`. Progress is computed, never stored.

## What is not stored

- Health Connect data (read fresh each time), except weights copied into `weightLog`.
- The generated plan (rebuilt from inputs).
- Challenge progress and achievements (computed from history and workouts).

## Retention summary

| Data | Kept |
|---|---|
| Day history (`state.history`) | Kept for good |
| Workout sessions | Kept for good |
| Meals | 1 year |
| Drinks | 1 year |
| Starter walks | Last 120 entries |
| Measurements | 800 days |
| Weight log | No limit |

Check-ins and workouts are kept for good (Batch 2), so all-time counts such as the "went 100 times" badge no longer fall. Meals and drinks are kept for a year (`src/retain.ts`).

## Backup format

`src/backupCore.ts` writes one JSON object:

```json
{ "app": "irritator", "v": 1, "at": 1765700000000,
  "state": {}, "water": {}, "food": {}, "starter": null,
  "plan": null, "workouts": null, "measure": null, "challenges": null }
```

- `parseBackup` accepts the object even with extra text around it (pasted from a chat app), rejects other apps and other versions, and checks that `state.days` has 7 entries and `history` and `food.meals` are arrays.
- On restore, `alarmAt`, `dismissedAt`, `checkedInAt`, `leftHomeAt` and `verify` are cleared so nothing stale rings. The phone's own USDA key is kept. The app then reloads.
- Any new storage key must be added to `KEYS` in `src/backup.ts`, to `Parts`, `makeBackup` and `parseBackup` in `src/backupCore.ts`, and to the restore summary lines. If the change is not backward compatible, bump `BACKUP_VERSION`.

## Rules for changing the data model

1. Add new fields as optional or with a default in the loader, so old saved JSON still loads.
2. Never rename a key without migration code that reads the old key.
3. Add the field or key to backup and restore in the same change.
4. If the background geofence task writes the key, save with the outside-save pattern (see [Architecture](architecture.md#saves-from-outside-the-open-app)).
5. Update this page.
