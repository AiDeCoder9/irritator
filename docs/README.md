# IRRITATOR documentation

IRRITATOR is an Android app built with Expo and React Native. At its centre is a gym alarm that keeps nagging until you check in at the gym. Around it the app has grown into a full training companion: generated training plans, workout logging, food, water, sleep, body measurements, challenges and progress. Everything is stored on the phone. There is no account and no server of our own.

These docs describe the app as it is on `main` at commit `5465bdb` (version 0.6.0, after PR #1), and the features planned next. They were written by reading the code. The app was not run while writing them, so behaviour that only shows on a phone is described from the code.

## Contents

| Doc | What it covers |
|---|---|
| [Features](features.md) | What the app does, screen by screen and feature by feature |
| [Architecture](architecture.md) | How the code is laid out, how screens are chosen, and what runs when |
| [Data model](data-model.md) | Every saved key on the phone, its shape, and how long data is kept |
| [Alarm and check-in](alarm-and-checkin.md) | The alarm, nags, phases, streaks, background geofencing and the PR #1 fix |
| [Development](development.md) | Setting up, running, testing, building the APK and shipping updates |
| [Known issues and tech debt](known-issues.md) | Bugs, dead code and stale docs found while writing these pages |
| [Fix plan](fix-plan.md) | How the known issues would be fixed, in six batches, with open decisions |
| [Roadmap](roadmap.md) | The 14 ranked picks from the gap review, each with a short spec |
| [Spec: fair streaks](specs/01-fair-streaks.md) | Detailed spec for pick 1 |
| [Spec: shrink, don't skip](specs/02-shrink-dont-skip.md) | Detailed spec for pick 2 |
| [Spec: accountability buddy](specs/03-accountability-buddy.md) | Detailed spec for pick 3 |

## Conventions used in these docs

- File paths are relative to the repo root, for example `src/alarm.ts`.
- "Pure" modules (most files ending in `Core.ts`) hold logic with no storage or phone APIs, so they can be tested with plain Node.
- Times are local phone time unless a page says otherwise. Weekdays are indexed like `Date.getDay()`, so 0 is Sunday.
- When a page says "verified" it means the statement was checked against the code at `5465bdb`. Nothing here was checked on a device.

## Keeping these docs true

Update the matching page in the same pull request as any change to behaviour, storage keys or notifications. The data model page matters most, because a wrong key or shape there can lead to lost user data during a migration or restore.
