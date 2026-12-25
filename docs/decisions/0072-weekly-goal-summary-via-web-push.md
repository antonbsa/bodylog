---
status: Accepted
area: product
amends: ["0050", "0054", "0064"]
---

# 0072 — Weekly Goal Summary via Web Push

## Status

Accepted

## Context

A weight goal ([ADR 0054](0054-weight-goal-with-optional-secondary-targets.md)) moves over weeks, and seeing where it stands takes opening Home. The user wants a weekly push saying how the week went. ADR 0050 left a weekly summary out of scope, and ADR 0064 limits the app to two notification types.

Home names a goal's status in one or two words, some of them unfavorable ("Behind", "Out of range"). On a card the user chose to open, beside the numbers, that reads as a fact; as a notification that arrives by itself, it reads as a scolding.

## Decision

- **A third notification type, one switch per device.** `push_subscriptions` gains a `weekly_summary` flag, off by default, beside the two of ADR 0064, and a device keeps its row while any of the three is on. An account-level flag was rejected: with both reminders off no device is subscribed, so the switch would look on while nothing is sent.
- **Sundays at 20:00.** It goes out on the last evening of the Monday-to-Sunday week it covers, in the account's time zone, after the usual morning weigh-in, so the week is complete, and away from the daily reminder. The time is a constant, not a setting.
- **Only with something to say.** It needs an active goal and at least one record in the week; otherwise nothing is sent.
- **Home's rules.** Status and distance come from the same `domain/` functions as Home, and on a Sunday the 7 days ending today are the week, so the notification and Home agree.
- **Encouraging text, in this notification only.** This is the exception to ADR 0054's ban on motivational copy. A favorable status is named and celebrated. An unfavorable one is never named: the text gives the distance left, when there is one, and an encouragement for the new week. It stays truthful: the week's average and its variation are always stated, and an unfavorable week is never described as on pace. The bans on health advice and on suggesting targets remain, and Home and the rest of the app keep their factual tone.
- **In the account's language and units.** The Worker writes the text from the same catalogs as the app's ([ADR 0056](0056-english-base-language-with-pt-br-and-es-translations.md)), like the other notifications', and sends it ready to show.
- **On the device.** It has its own tag, sets no icon badge, and tapping it opens Home. Preview sends nothing.

## Consequences

- The app gains a third notification type; any other needs its own decision.
- A record logged on Sunday after 20:00 is not in the summary, and an account whose Reminder time is 20:00 can get both notifications in the same minute.
- A user who wants to know that they are behind reads it on Home, since the notification only implies it.
- The job queries only on Sunday and Monday in UTC, the days on which it is Sunday evening somewhere.
- Alternatives not taken: an account-level switch, Monday at the Reminder time (it arrived with the daily reminder), a day or time the user picks, Home's status labels in the text, and leaving out the variation in an unfavorable week.
