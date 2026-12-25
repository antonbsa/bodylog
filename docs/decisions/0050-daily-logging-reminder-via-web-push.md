---
status: Accepted
area: product
amends: ["0046"]
amended-by: ["0063", "0064", "0072"]
---

# 0050 — Daily Logging Reminder via Web Push

## Status

Accepted

## Context

Logging depends on remembering to measure every morning, and the product listed notifications as a non-goal. A browser can't reliably schedule a notification by itself, so the Worker has to send it. Only the daily logging reminder moves into scope; other notifications, including a weekly progress summary, stay out.

## Decision

- **Web Push, no new dependency.** The Worker sends the push with a hand-written WebCrypto sender (RFC 8291 payload encryption, RFC 8292 VAPID JWT). The npm `web-push` package relies on Node crypto, so it isn't used. The `Topic` header is omitted for `web.push.apple.com`.
- **Bounded delivery.** Sign-up is open and the Worker POSTs to the stored endpoint, so a new subscription is accepted only for the push services of the supported browsers (FCM, Mozilla autopush, Apple, WNS; legacy GCM endpoints are excluded). Rows stored before that are not migrated or re-checked at send time and can still be deleted. Each push request aborts after 5 seconds and counts as `failed`, keeping the subscription, so one slow host can't stall the run.
- **Push-only service worker.** `apps/web/public/service-worker.js` handles only `push` and `notificationclick`: no `fetch` handler and no caching, so offline behavior stays out of scope (amended by [ADR 0063](0063-offline-first-logging-with-a-persisted-cache-and-an-outbox.md): the worker now precaches the app shell). The notification has a fixed `tag`, so a new reminder replaces the previous one, and a click opens Registro.
- **Per-device on/off, per-account time.** `users.reminder_time` (`HH:MM`, nullable) belongs to the account, applies to every device and is kept when the reminder is turned off. `push_subscriptions` holds one row per device, unique by endpoint; a reminder is on for a device when it has a row, with no account-level flag. An endpoint stored under another account moves to the caller.
- **Minutely cron in production only.** A `* * * * *` Cron Trigger in `[env.production]` finds users whose local `HH:MM` in `users.time_zone` (fallback `America/Sao_Paulo`) matches `reminder_time` and who haven't logged that local date. Preview sends nothing. A 404/410 from the push service deletes the subscription; other failures are logged and not retried. A `*/15` schedule, which would restrict the time to 15-minute steps, is a later optimization.
- **iOS needs the installed app.** iOS and iPadOS 16.4 added Web Push for Home Screen web apps ([WebKit: Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)), and that post describes no support for pages in a Safari tab. Where push isn't supported, Ajustes disables the switch and says to install the app.
- **Amends 0046.** Ajustes shows the device time zone read-only, inside the reminder section only, so the user sees where the time is computed. It stays non-editable; the device remains the source.

## Consequences

- The product gains one notification type; any other needs its own decision.
- A real push can only be checked on a device with the installed PWA, in production.
- A minutely cron costs one D1 query per minute; users who never enabled the reminder cost nothing beyond it.
- `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` become required Worker secrets.
- Alternatives not taken: the `web-push` package (Node crypto), an account-level enabled flag (a second device would show on without a subscription), per-device times, and a cron in preview.
