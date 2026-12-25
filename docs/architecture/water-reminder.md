# Water Reminder

How a phone gets the notification saying the user is behind on water. Part of the [architecture overview](overview.md).

## Responsibility

At each water check of an account, tell the devices that turned the water reminder on how far behind pace the account is, when the next container should already be finished ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)).

## How It Works

It runs on the same minutely cron, subscriptions and Web Push sender as the [daily reminder](daily-reminder.md), as a separate job, so a failure in one never stops the other. A push subscription carries one flag per notification type: a device has a row while any is on, and each job reads only its own flag.

The job skips every minute but one in 15, which keeps its D1 reads low. On that minute it reads in one query the accounts with Water on and a device with the water reminder on, and for each:

1. Stops unless the account's local clock is inside its window, from the reminder time (07:00 while unset) to the stop-drinking time.
2. Reads the total and the latest log time of the local date's water logs.
3. Stops unless a water check fell in the last 15 minutes and the account is behind pace. `isWaterCheckDue` in `domain/water.ts` has the schedule.
4. Sends each device the approximate shortfall in ml and in default containers, in the account's language.

- **The checks follow the logs.** The user logs a container when it is finished, so the first check is when expected water reaches the total plus one default container, and it repeats every 2 h. When one container or less is missing to the target, the only check is 2 h before the window end. None falls within 2 h of the latest log or the window start. For 08:00–22:00, 3,100 ml and a 1,100 ml container, a day with no log has its first check at 12:59, and logging 1,100 ml at 09:00 moves it to 17:57.
- **Approximate amounts.** The message rounds the shortfall to the nearest 50 ml, never below 50, and shows it in halves of the default container under the name the user gave it: "You're about 1,650 ml behind on water (≈ 1½ × Bottle)." The halves come from the shortfall before that rounding, and below a quarter of a container the message has only the ml. The Home card keeps exact amounts, so its total, ideal and shortfall add up.
- **No sending state.** A log or a changed setting moves the checks still to come, and nothing records what was sent.
- **On the device.** The notification has its own tag, so a new one replaces the previous water reminder and never the daily one. It sets no icon badge, and tapping it opens Home.
- **Local time.** A check on a time the zone skips on its spring-forward day is lost, and one in the hour repeated on the fall-back day sends twice, which the tag collapses on the device.
- **Production only.** The cron exists only in the production environment, so preview sends nothing.

## Failure Modes

Push failures behave as for the [daily reminder](daily-reminder.md#failure-modes): a subscription reported gone is deleted, which turns off every notification for that device, and any other failure is logged under the `water-reminder` job and not retried. A run the job misses loses the checks of its 15 minutes, and so does a window that ends before the run that would find the check.

## Known Limits

- The job sees only synced logs, so a reminder can arrive while drinks logged offline wait in the device's queue; opening the app from it syncs them.
- The notification offers no action: logging happens in the app.
