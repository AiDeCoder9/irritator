# IRRITATOR

An Android fitness app built around a gym alarm that keeps nagging until you check in at the gym. Around the alarm it has generated training plans, workout logging, food, water, sleep, body measurements, challenges and progress. Everything is stored on the phone, with no account and no server of its own.

Built with Expo SDK 58 and React Native. Version 0.6.0.

## Documentation

All documentation is in [`docs/`](docs/README.md):

- [Features](docs/features.md): what the app does, area by area
- [Architecture](docs/architecture.md): code layout, how screens are chosen, what runs when
- [Data model](docs/data-model.md): every saved key, its shape, retention and backup
- [Alarm and check-in](docs/alarm-and-checkin.md): alarm, nags, phases, streaks and background check-in
- [Development](docs/development.md): set up, run, test, build the APK and ship updates
- [Known issues and tech debt](docs/known-issues.md), and the [fix plan](docs/fix-plan.md) for them
- [Roadmap](docs/roadmap.md), with detailed specs for [fair streaks](docs/specs/01-fair-streaks.md), [shrink, don't skip](docs/specs/02-shrink-dont-skip.md) and the [accountability buddy](docs/specs/03-accountability-buddy.md)

## Quick start

Needs Node 20 or newer, Android Studio and an Android phone with USB debugging. Expo Go will not work, because the app uses native modules.

```bash
npm install
npx expo run:android
```

The first build takes 5 to 15 minutes. Then allow notifications, "Alarms & reminders" and unrestricted battery for IRRITATOR. Full steps are in [Development](docs/development.md).

## Getting the app without building it

Every push to `main` builds an APK in GitHub Actions and publishes it as a prerelease named `build-<number>`. Download the `.apk` on the phone and install it. Installed apps also update themselves from these releases and from over-the-air JavaScript updates.
