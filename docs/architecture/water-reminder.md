# Water Reminder

How a phone gets the notification saying the user is behind on water. Part of the [architecture overview](overview.md).

## Responsibility

At each water check of an account, tell the devices that turned the water reminder on how far behind pace the account is, when it is behind by enough to matter ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)).

## How It Works

It runs on the same minutely cron, subscriptions and Web Push sender as the [daily reminder](daily-reminder.md), as a separate job, so a failure in one never stops the other. A push subscription carries one flag per reminder type: a device has a row while either is on, and each job reads only its own flag.

Every minute, the job reads in one query the accounts with Water on and a device with the water reminder on, and for each:

1. Derives the day's water checks from the current settings: the window from the reminder time (07:00 while unset) to the stop-drinking time, the target and the default container's capacity. The schedule lives in `domain/water.ts`.
2. Stops unless the minute on the account's local clock is one of them.
3. Sums the local date's water logs and stops unless the account is below expected water by at least half the default container.
4. Sends each device the shortfall in ml and containers, in the account's language.

- **No sending state.** Changing a setting changes the checks still to come, and nothing records what was sent.
- **On the device.** The notification has its own tag, so a new one replaces the previous water reminder and never the daily one. It sets no icon badge, and tapping it opens Home.
- **Local time.** A check on a time the zone skips on its spring-forward day is lost, and one in the hour repeated on the fall-back day sends twice, which the tag collapses on the device.
- **Production only.** The cron exists only in the production environment, so preview sends nothing.

## Failure Modes

Push failures behave as for the [daily reminder](daily-reminder.md#failure-modes): a subscription reported gone is deleted, which turns off both reminders for that device, and any other failure is logged under the `water-reminder` job and not retried. A minute the job misses loses that check.

## Known Limits

- The job sees only synced logs, so a reminder can arrive while drinks logged offline wait in the device's queue; opening the app from it syncs them.
- The notification offers no action: logging happens in the app.
