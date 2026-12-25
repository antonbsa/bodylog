# Weekly Summary

How a phone gets the Monday notification on last week's progress toward the goal. Part of the [architecture overview](overview.md).

## Responsibility

Every Monday at the account's reminder time, tell the devices that turned the summary on how the week that just ended went against the weight goal ([ADR 0072](../decisions/0072-weekly-goal-summary-via-web-push.md)).

## How It Works

It runs on the same minutely cron, subscriptions and Web Push sender as the [daily reminder](daily-reminder.md), as a separate job, so a failure in one never stops the others, and reads only its own flag on the push subscription.

The job stops at once from Wednesday to Saturday in UTC, when it is Monday nowhere. On the other days it reads in one query the accounts with a device with the summary on, and for each:

1. Stops unless it is Monday on the account's local clock, at the reminder time (07:00 while unset).
2. Stops without an active goal, or with one that started after the week ended.
3. Reads the measurements of that week and the one before, and stops when the week has none.
4. Computes the goal progress on the week's Sunday with `goalProgress` in `domain/goal-progress.ts`, the function Home uses with today's date.
5. Sends each device the week's average weight with its variation, a sentence on the goal and the secondary targets with a value, in the account's language and units.

- **The text follows the status.** `weekly-summary-notification.ts` has one sentence per status and language. An unfavorable status is worded as the distance left and an encouragement, never by its name.
- **No sending state.** Nothing records what was sent.
- **On the device.** The notification has its own tag, sets no icon badge, and tapping it opens Home.
- **Local time.** A reminder time the zone skips on a Monday loses that week's summary, and one it repeats sends twice, which the tag collapses on the device.
- **Production only.** The cron exists only in the production environment, so preview sends nothing.

## Failure Modes

Push failures behave as for the [daily reminder](daily-reminder.md#failure-modes): a subscription reported gone is deleted, which turns off every notification for that device, and any other failure is logged under the `weekly-summary` job and not retried. If the job misses its minute, that week has no summary.

## Known Limits

- The job sees only synced records, so a measurement still in a device's outbox is missing from the averages.
- Home on Monday can show another status, since its 7 days end today and not on Sunday.
