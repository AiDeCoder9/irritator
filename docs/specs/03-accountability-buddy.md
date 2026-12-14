# Spec 3: Accountability buddy

Status: proposed. Rank 3 in the [Roadmap](../roadmap.md). Effort: small (about 2 to 4 days). Independent of specs 1 and 2, but uses the `missed` result from [Fair streaks](01-fair-streaks.md) if that exists.

## Problem

Every leading accountability product puts another person in the loop (GymRats groups, Forfeit's referee friend, Ladder teams). IRRITATOR's nags come only from the phone, which is easy to ignore. Adding friends and groups properly needs accounts and a server, which would end the all-on-phone model.

## Goal

Put **one person** in the loop with **no server**: the app writes a ready message, and the user sends it from their own messaging app. Knowing that a skip means telling your friend is the push.

## User behaviour

### Set up

Settings > **Accountability buddy**:

1. Buddy's name (required).
2. How to reach them: **WhatsApp**, **SMS** or **Any app** (Android share sheet). WhatsApp and SMS need a phone number, typed in. No contacts permission.
3. When to message:
   - When I skip (default on)
   - When I miss two scheduled days in a row (default on)
   - Weekly report card on Sunday (default off)
4. Tone: **Friendly** or **Blunt**, which picks the message template.
5. A line reminding the user to tell their buddy first, so the messages are welcome.

### When you skip

After the skip is confirmed, a full screen appears: "Tell Priya you skipped." It shows the message, editable, for example:

> I skipped the gym today (day 23 of my streak). Reason: "work deadline". Ask me tomorrow if I went.

- **Send to Priya** opens WhatsApp or the SMS app with the message filled in, or the share sheet. The user presses send there.
- **Not now** closes the screen. It is logged as not sent. The screen does not come back for that day.
- The skip itself is already recorded; this screen never blocks or undoes it.

Optional stricter mode (off by default, a decision for Sajan): the skip only completes after the user opens the send screen. The app still cannot know whether the message was actually sent.

### When you miss two in a row

When the app records a second consecutive `missed` (or `skipped`) scheduled day, the same screen appears the next time the app is opened, with a two-miss template: "I've missed the gym two days in a row. Can you check on me?". A notification also points to it, because the app may be closed.

### Weekly report card

On Sunday, the weekly review gets a **Share with Priya** button that makes an image with the week's sessions, streak and one highlight (using the existing share card code) and opens the chosen app.

## Where it goes in the code

| Change | File |
|---|---|
| Message templates and the "should we prompt?" rules (skip, two misses, weekly, once per day) | `src/buddyCore.ts` (new, pure) |
| Opening the app: `Linking.openURL('https://wa.me/<digits>?text=…')` for WhatsApp, `Linking.openURL('sms:<number>?body=…')` for SMS, `Share.share({ message })` otherwise; fall back to the share sheet if `openURL` fails | `src/buddy.ts` (new) |
| Settings row and setup screen | `src/screens.tsx` (`SettingsScreen`), new `src/buddyScreen.tsx`, a new `buddy` route in `App.tsx` |
| Show the prompt after `skipToday`, and after the missed-day effect writes a second miss | `App.tsx` |
| Notification for the two-miss prompt | `src/buddy.ts` |
| Weekly report image | `src/reviewScreen.tsx`, `src/shareCardCore.ts` |
| Backup and restore of the buddy settings | `src/backupCore.ts` (part of `state`, so automatic) |

## Data changes

```ts
// src/store.ts State
buddy: {
  name: string;
  channel: 'whatsapp' | 'sms' | 'share';
  phone: string | null;        // digits and leading +, only for whatsapp and sms
  onSkip: boolean;
  onTwoMisses: boolean;
  weekly: boolean;
  tone: 'friendly' | 'blunt';
} | null;                       // default null
buddyLog: { date: string; why: 'skip' | 'twoMisses' | 'weekly'; opened: boolean }[];  // last 30 entries
```

- `buddy` is the user's own data and is included in backups. The privacy screen should say that the buddy's name and number stay on the phone and are only passed to the messaging app the user picks.
- Update [Data model](../data-model.md).

## Edge cases

- **WhatsApp not installed:** `openURL` fails; fall back to the share sheet with the same text.
- **Number formats:** store digits with an optional leading `+`. WhatsApp needs the full international number without `+`; show a hint ("include the country code, for example 977…").
- **Skip from the background:** skips only happen in the open app, so the prompt can always show. Misses can be recorded when the app opens; show the prompt then.
- **Several triggers on one day:** at most one prompt per day; a skip that is also the second miss uses the two-miss template.
- **Made-up or frozen days** ([Fair streaks](01-fair-streaks.md)): a day saved later still triggered the prompt at the time. Do not send a follow-up.
- **Excused days:** never trigger a message.
- **Shared phone or privacy:** the reason the user typed goes into the message. Let them edit it before sending, and offer "Leave my reason out" in setup.
- **No sending without the user:** the app must never send SMS itself. Sending SMS silently would need the `SEND_SMS` permission, which Google Play restricts, and would send messages in the user's name without a final look.

## Tests

`tests/buddyCore.test.ts`: templates fill correctly with and without a reason; two-miss detection across rest days; once-per-day rule; excused days never trigger; URL building for WhatsApp and SMS with special characters encoded.

## Decisions for Sajan

1. Should the stricter mode (skip completes only after opening the send screen) exist?
2. Default tone.
3. Should the buddy also get good news, like a new record or a 30-day streak?
