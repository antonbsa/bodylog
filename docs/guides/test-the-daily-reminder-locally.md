# Test The Reminders Locally

Use this page to make the daily and water reminders and the weekly summary fire on your machine. The cron trigger exists only in production, but `wrangler dev` exposes the `scheduled()` handler over HTTP. For how they work see [Daily reminder](../architecture/daily-reminder.md), [Water reminder](../architecture/water-reminder.md) and [Weekly summary](../architecture/weekly-summary.md).

## Prerequisites

- The app runs locally ([Run locally](run-locally.md)). The committed `.env.development` carries a dev-only VAPID pair, so a local browser can subscribe.
- A browser that supports Web Push (`localhost` counts as a secure context) and internet access, since the subscription points at the browser vendor's push service.

## Daily Reminder

1. Run `npm run dev` and sign in at `http://localhost:5173`.
2. In Settings > Reminders, turn on the reminder (**Lembrar de registrar** in pt-BR), grant the permission, and set "Weigh-in time" to the current minute in the time zone its form shows.
3. Make sure the date has no measurement.
4. Fire the job:

   ```sh
   curl "http://localhost:8787/cdn-cgi/handler/scheduled"
   ```

   If that answers 404, add `--test-scheduled` to the `wrangler dev` command.

### Check

A notification appears when the time matches the minute of the call and the account has no record for its local date. Tapping it opens `/entry`.

## Water Reminder

The job looks for water checks only on minutes 00, 15, 30 and 45, so the call simulates a time instead of waiting for one.

1. With the app running and signed in, turn on Water in Settings > Water, set the daily target to 1,000 ml, "Stop drinking at" to 21:00 and, in Settings > Reminders, "Weigh-in time" to 07:00, and keep a 500 ml default container. The first check of a day with nothing logged is then 14:00.
2. Turn on the water reminder (**Lembrar de beber água** in pt-BR) and grant the permission.
3. Make sure nothing is logged today, then fire the job as if it were 14:00:

   ```sh
   curl "http://localhost:8787/cdn-cgi/handler/scheduled?time=$(node -p 'new Date().setHours(14, 0, 0, 0)')"
   ```

### Check

A notification states the shortfall ("500 ml" and "1 container"), with no badge on the icon. Tapping it opens Home.

## Weekly Summary

The job acts only on Mondays, so the call simulates the latest one.

1. With the app running and signed in, set a goal that started before last week in Settings > Goal, and make sure last week (Monday to Sunday) has a measurement.
2. In Settings > Reminders, turn on the weekly summary (**Resumo semanal da meta** in pt-BR), grant the permission, and set "Weigh-in time" to 07:00.
3. Fire the job as if it were 07:00 on this week's Monday:

   ```sh
   curl "http://localhost:8787/cdn-cgi/handler/scheduled?time=$(node -p 'const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); d.setHours(7, 0, 0, 0)')"
   ```

### Check

A notification titled with last week's dates states the average weight and a line on the goal, with no badge on the icon. Tapping it opens Home.

## When It Fails

| Symptom                                                 | Cause                                                                                                                                 | Fix                                                                                                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `curl` answers 404                                      | `wrangler dev` runs without the scheduled-handler route                                                                               | Add `--test-scheduled` to the `wrangler dev` command.                                                                                                              |
| No daily notification                                   | The set time isn't the current minute, or the date already has a measurement                                                          | Set the current minute, delete that day's measurement, and call again.                                                                                             |
| Settings shows the "install the app" message on a phone | `dev:lan` serves plain HTTP, which is not a secure context, so the browser hides Push (iOS also needs 16.4+ and the home-screen icon) | Test on the preview deploy (HTTPS). Preview needs `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`: check with `npx wrangler secret list --env preview` from `apps/api`. |
| The reminder worked before and stopped on a device      | The VAPID public key changed, which invalidates every stored subscription                                                             | Turn the reminder off and on again on that device.                                                                                                                 |
| No water notification                                   | The simulated time has no check, something is logged today, or Water or the water reminder is off                                     | Undo or remove today's logs, compare the settings with step 1, and call again with 14:00. If the account's time zone is not the machine's, simulate 14:00 there.   |
