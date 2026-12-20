---
status: Accepted
area: product
amends: ["0012", "0050", "0053", "0054"]
---

# 0064 — Water Intake with Pace Reminders

## Status

Accepted

## Context

The owner's training plan sets a daily water target (3 L, drunk between the morning weigh-in and about two hours before bed) and reads low hydration when explaining a bad day. FatSecret, where diet is tracked, logs water only on premium. Fixed phone alarms saying "by now you should have drunk X" exist since May 2026, but they fire whether or not the owner is on track, and drinking from containers of different sizes (a 1.1 L bottle, a smaller one at the gym, a glass) turns each alarm into mental math. ADR 0053 rejected water as a Measurement field because a next-morning estimate is imprecise; logging each drink when it happens removes that objection.

Off-the-shelf iOS water apps were checked: the ones with export didn't show reminders aware of what was already drunk, and none feeds the gym-tracker sync. The gym-tracker app (Worker + D1) has no spec yet and is a weekly analysis dashboard, not an app opened many times a day. BodyLog is already the installed PWA opened daily, with Web Push and a minutely cron (ADR 0050).

## Decision

- **Water is a one-off scope exception.** BodyLog tracks water intake and nothing else beyond body measurements: no coffee, steps, protein or other intake or habit. The product Non-Goal reads "training or diet tracking (except alcohol intake as a measurement-noise explainer, and water intake)".
- **Off by default, per account.** The water card, containers and water reminder appear only after the account turns Water on in Settings, like the body-state fields (ADR 0053). Turning it off hides them and keeps the data.
- **Separate from the Measurement.** A Water log is its own record, not a Measurement field: a Measurement requires weight (ADR 0009) and is a once-a-day weigh-in, while water accrues through the day, often before the weigh-in is logged, and a water-only Measurement would also silence the daily logging reminder.
- **Containers and Water logs.** The user keeps named Containers with a capacity in ml, one of them the default. Tapping a Container logs its capacity now; "Other amount" logs any ml; "Undo" deletes today's latest Water log. A Water log copies the amount, so editing or deleting a Container never rewrites history. Logs are always for now and today: no picking a time or a past date; a forgotten drink is logged when remembered, which keeps the daily total right and only misplaces it within the day. Water is in ml only, whatever the account's units (ADR 0057).
- **Water target and Drinking window.** One daily Water target per account, editable. The Drinking window starts at the account's Reminder time (07:00 while unset), since the weigh-in protocol is to weigh before drinking (ADR 0053), and ends at a per-account "stop drinking at" time, 21:00 by default, with the hint "1–2 h before bed"; a separate bedtime setting would be one more field for the same result.
- **Target suggestion, the one recommendation.** Settings offers "Suggest", which fills 35 ml/kg × the latest weight, rounded to 100 ml, labeled as a common rule of thumb and not a guideline; turning Water on starts with that value, or 2,500 ml with no weight recorded. This is the only exception to the ban on recommendations of ADRs 0012 and 0054: the app never adjusts the target by itself, by training day or by weather.
- **Water pace.** Expected water rises linearly from 0 at the window start to the Water target at its end. Home shows the daily total, the target and the Water pace: "On pace" when the total reaches the expected amount, otherwise "Behind" by the missing ml and the same amount in default containers (one decimal), so the math is never left to the user.
- **Water checks.** The water reminder is evaluated at fixed moments of the window: each time expected water reaches another multiple of the default container's capacity, and at the window end. At a check, a device with the water reminder on gets a notification only when the daily total is below expected water; the message carries the shortfall in ml and containers, and tapping it opens Home. Checks are derived from the settings at the minute the cron runs, so no sending state is stored; a check on a time the zone skips is lost, as with the daily reminder. An inactivity rule ("N minutes without a log") was rejected: it needs stored state and fires while the user is ahead.
- **Amends 0050: one switch per reminder type.** Settings has a water reminder switch per device, next to the daily logging reminder. A push subscription stops meaning "the daily reminder is on": it carries one flag per reminder type, and a device keeps its row while either is on. The water notification has its own tag, so it never replaces the daily reminder. Preview still sends nothing.
- **No action from the notification.** iOS Home Screen web apps don't show notification action buttons or manifest shortcuts ([Apple Developer Forums](https://developer.apple.com/forums/thread/726793), [firt.dev iOS PWA notes](https://firt.dev/notes/pwa-ios/)), so logging always happens in the app, one tap after opening the notification.
- **Only daily totals leave the app.** The collector gains `GET /api/collector/water` and the MCP server the tool `list_water_totals`, each returning `{ date, totalMl }` per date with at least one Water log over an optional inclusive range, read with the same personal token. History, Trends and CSV carry no water; the scheduled D1 export (ADR 0042) is its backup.

## Consequences

- BodyLog gains a second notification type and its first record logged many times a day, with the user's time zone deciding which date each Water log belongs to.
- The gym-tracker `bodylog_sync` needs a change to read the new collector route.
- Replaces the water entry in the alternatives ADR 0053 did not take, and the "only the daily logging reminder exists" rule of ADR 0050.
- Alternatives not taken: water as a Measurement field (above), waiting for the gym-tracker app, an off-the-shelf app, fixed reminder times (the May alarms), an inactivity reminder, a bedtime setting, a per-day-type target, a write-scoped token for an iOS Shortcut, and water in History, Trends or CSV.
