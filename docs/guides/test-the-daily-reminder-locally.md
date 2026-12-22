# Test The Reminders Locally

Use this page to make the daily and water reminder notifications fire on your machine. The cron trigger exists only in production, but `wrangler dev` exposes the `scheduled()` handler over HTTP. For how they work see [Daily reminder](../architecture/daily-reminder.md) and [Water reminder](../architecture/water-reminder.md).

## Prerequisites

- The app runs locally ([Run locally](run-locally.md)). The committed `.env.development` carries a dev-only VAPID pair, so a local browser can subscribe.
- A browser that supports Web Push (`localhost` counts as a secure context) and internet access, since the subscription points at the browser vendor's push service.

## Daily Reminder

1. Run `npm run dev` and sign in at `http://localhost:5173`.
2. In Settings, turn on the reminder (**Lembrar de registrar** in pt-BR), grant the permission, and set the time to the current minute in the time zone shown.
3. Make sure the date has no measurement.
4. Fire the job:

   ```sh
   curl "http://localhost:8787/cdn-cgi/handler/scheduled"
   ```

   If that answers 404, add `--test-scheduled` to the `wrangler dev` command.

### Check

A notification appears when the time matches the minute of the call and the account has no record for its local date. Tapping it opens `/entry`.

## Water Reminder

A water check only falls at least 2 hours into the window, so set the window around the current time. These steps need the current time to be between 02:00 and 21:59.

1. With the app running and signed in, turn on Water in Settings, set the daily target to 1,000 ml and keep a 500 ml default container.
2. Set the reminder time to 2 hours before the current minute (the time row shows once a reminder is on) and "Stop drinking at" to 2 hours after it. The one check of that window is now.
3. Turn on the water reminder (**Lembrar de beber água** in pt-BR) and grant the permission.
4. Make sure today's water total is 250 ml or less, then fire the job with the same `curl` as above.

### Check

A notification states the shortfall ("500 ml" and "1 container" with nothing logged), with no badge on the icon. Tapping it opens Home.

## When It Fails

| Symptom                                                 | Cause                                                                                                                                 | Fix                                                                                                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `curl` answers 404                                      | `wrangler dev` runs without the scheduled-handler route                                                                               | Add `--test-scheduled` to the `wrangler dev` command.                                                                                                              |
| No daily notification                                   | The set time isn't the current minute, or the date already has a measurement                                                          | Set the current minute, delete that day's measurement, and call again.                                                                                             |
| Settings shows the "install the app" message on a phone | `dev:lan` serves plain HTTP, which is not a secure context, so the browser hides Push (iOS also needs 16.4+ and the home-screen icon) | Test on the preview deploy (HTTPS). Preview needs `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`: check with `npx wrangler secret list --env preview` from `apps/api`. |
| The reminder worked before and stopped on a device      | The VAPID public key changed, which invalidates every stored subscription                                                             | Turn the reminder off and on again on that device.                                                                                                                 |
| No water notification                                   | The call isn't in the check's minute, Water or the water reminder is off, or the total is within 250 ml of expected                   | Recompute the two times from the current minute and call again within it.                                                                                          |
