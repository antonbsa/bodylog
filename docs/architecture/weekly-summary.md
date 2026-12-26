# Weekly Summary

How a phone gets the Sunday notification on the week's progress toward the goal. Part of the [architecture overview](overview.md).

## Responsibility

Every Sunday at 20:00 on the account's clock, tell the devices that turned the summary on how the week went against the weight goal ([ADR 0072](../decisions/0072-weekly-goal-summary-via-web-push.md)).

## How It Works

It runs on the same minutely cron, subscriptions and Web Push sender as the [daily reminder](daily-reminder.md), as a separate job, so a failure in one never stops the others, and reads only its own flag on the push subscription.

The job stops at once from Tuesday to Saturday in UTC, when it is Sunday evening nowhere. On the other days it reads in one query the accounts with a device with the summary on, and for each:

1. Stops unless it is Sunday 20:00 on the account's local clock. The account's reminder time plays no part.
2. Stops without an active goal.
3. Reads the measurements of that week and the one before, and stops when the week has none.
4. Computes the goal progress with `goalProgress` in `domain/goal-progress.ts`, as Home does. Its 7 days ending today are the week itself.
5. Sends each device the week's average weight with its variation, a sentence on the goal and the secondary targets with a value, in the account's language and units.

- **The text follows the status.** The message catalogs have one sentence per status, under `notification.weekly.goal`. An unfavorable status is worded as the distance left and an encouragement, never by its name.
- **No sending state.** Nothing records what was sent.
- **On the device.** The notification has its own tag, sets no icon badge, and tapping it opens Home.
- **Local time.** In a zone that skipped 20:00 on a Sunday, that week would have no summary.
- **Production only.** The cron exists only in the production environment, so preview sends nothing.

## Failure Modes

Push failures behave as for the [daily reminder](daily-reminder.md#failure-modes): a subscription reported gone is deleted, which turns off every notification for that device, and any other failure is logged under the `weekly-summary` job and not retried. If the job misses its minute, that week has no summary.

## Known Limits

- The job sees only synced records, so a measurement still in a device's outbox is missing from the averages, and so is one logged later that evening.
