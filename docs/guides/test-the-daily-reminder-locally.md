# Test The Daily Reminder Locally

Use this page to make the daily reminder notification fire on your machine. The cron trigger exists only in production, but `wrangler dev` exposes the `scheduled()` handler over HTTP. For how the reminder works see [Daily reminder](../architecture/daily-reminder.md).

## Prerequisites

- The app runs locally ([Run locally](run-locally.md)). The committed `.env.development` carries a dev-only VAPID pair, so a local browser can subscribe.
- A browser that supports Web Push (`localhost` counts as a secure context) and internet access, since the subscription points at the browser vendor's push service.

## Steps

1. Run `npm run dev` and sign in at `http://localhost:5173`.
2. In Settings, turn on the reminder (**Lembrar de registrar** in pt-BR), grant the permission, and set the time to the current minute in the time zone shown.
3. Make sure the date has no measurement.
4. Fire the job:

   ```sh
   curl "http://localhost:8787/cdn-cgi/handler/scheduled"
   ```

   If that answers 404, add `--test-scheduled` to the `wrangler dev` command.

## Check

A notification appears when the time matches the minute of the call and the account has no record for its local date. Tapping it opens `/entry`.

## When It Fails

| Symptom                                                 | Cause                                                                                                                                 | Fix                                                                                                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `curl` answers 404                                      | `wrangler dev` runs without the scheduled-handler route                                                                               | Add `--test-scheduled` to the `wrangler dev` command.                                                                                                              |
| No notification                                         | The set time isn't the current minute, or the date already has a measurement                                                          | Set the current minute, delete that day's measurement, and call again.                                                                                             |
| Settings shows the "install the app" message on a phone | `dev:lan` serves plain HTTP, which is not a secure context, so the browser hides Push (iOS also needs 16.4+ and the home-screen icon) | Test on the preview deploy (HTTPS). Preview needs `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`: check with `npx wrangler secret list --env preview` from `apps/api`. |
| The reminder worked before and stopped on a device      | The VAPID public key changed, which invalidates every stored subscription                                                             | Turn the reminder off and on again on that device.                                                                                                                 |
