---
status: Accepted
area: product
amends: ["0050", "0054", "0064"]
---

# 0072 — Weekly Goal Summary via Web Push

## Status

Accepted

## Context

A weight goal ([ADR 0054](0054-weight-goal-with-optional-secondary-targets.md)) moves over weeks, and seeing where it stands takes opening Home. The user wants a push at the start of each week saying how the last one went. ADR 0050 left a weekly summary out of scope, and ADR 0064 limits the app to two notification types.

Home names a goal's status in one or two words, some of them unfavorable ("Behind", "Out of range"). On a card the user chose to open, beside the numbers, that reads as a fact; as a notification that arrives by itself on a Monday morning, it reads as a scolding.

## Decision

- **A third notification type, one switch per device.** `push_subscriptions` gains a `weekly_summary` flag, off by default, beside the two of ADR 0064, and a device keeps its row while any of the three is on. An account-level flag was rejected: with both reminders off no device is subscribed, so the switch would look on while nothing is sent.
- **Mondays at the weigh-in time.** It covers the Monday to Sunday that just ended and goes out at the account's Reminder time, 07:00 while unset, in the account's time zone. It has no day or time of its own.
- **Only with something to say.** It needs an active goal that started on or before that Sunday and at least one record in the week; otherwise nothing is sent.
- **Home's rules, read on Sunday.** Status and distance come from the same `domain/` functions as Home, with Sunday as the date, so the 7-day average is the week's average. Home on Monday can differ, since its window ends today.
- **Encouraging text, in this notification only.** This is the exception to ADR 0054's ban on motivational copy. A favorable status is named and celebrated. An unfavorable one is never named: the text gives the distance left, when there is one, and an encouragement for the new week. It stays truthful: the week's average and its variation are always stated, and an unfavorable week is never described as on pace. The bans on health advice and on suggesting targets remain, and Home and the rest of the app keep their factual tone.
- **In the account's language and units.** The text lives in the Worker, like the water reminder's.
- **On the device.** It has its own tag, sets no icon badge, and tapping it opens Home. Preview sends nothing.

## Consequences

- The app gains a third notification type; any other needs its own decision.
- On Mondays a device with both on gets the daily reminder and the summary in the same minute, as two notifications.
- A user who wants to know that they are behind reads it on Home, since the notification only implies it.
- The job queries only from Sunday to Tuesday in UTC, the days on which it is Monday somewhere.
- Alternatives not taken: an account-level switch, a separate day or time, Home's status labels in the text, and leaving out the variation in an unfavorable week.
