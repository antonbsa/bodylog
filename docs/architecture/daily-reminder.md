# Daily Reminder

How a phone gets the notification asking to log today. Part of the [architecture overview](overview.md).

## Responsibility

At each account's chosen time, send one notification to every device that turned the reminder on, unless that account already logged its local date. The app sends two other notifications: the [water reminder](water-reminder.md) ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)) and the [weekly summary](weekly-summary.md) ([ADR 0072](../decisions/0072-weekly-goal-summary-via-web-push.md)).

## How It Works

Time belongs to the account and applies to every device; being on belongs to the device, whose push subscription carries a flag for this reminder. A browser cannot schedule a notification reliably, so the Worker sends it.

```mermaid
sequenceDiagram
    participant C as Cron Trigger
    participant J as Reminder job
    participant D as D1
    participant S as Push service
    participant P as Phone
    C->>J: Every minute (production only)
    J->>D: Accounts with a reminder time and a device with the reminder on
    loop each account
        J->>J: Is now the reminder minute on the account's local clock?
        J->>D: Is there a measurement for the local date?
        loop each device
            J->>S: Encrypted push, signed with the VAPID key
            S-->>J: Accepted, or 404/410 when the subscription is gone
            J->>D: Deletes the subscription on 404 or 410
        end
    end
    S->>P: Notification and icon badge
    P->>P: Tap opens Entry on today
```

- **Local time.** The clock is the account's stored time zone, taken from the device, else a default one. A local time that a zone skips on its spring-forward day sends nothing that day, and one it repeats on the fall-back day sends twice, which the notification's fixed tag collapses on the device.
- **The sender is hand-written** on the platform's crypto (payload encryption and VAPID signing), because the usual package depends on Node crypto.
- **In the account's language.** The Worker writes every notification's text from the message catalogs it shares with the client, in `domain/locales/`, and sends it ready to show. If a push arrives without readable text, the service worker shows the same message in the device's language.
- **Cleared by logging.** Home clears the badge and the notification once the day has a measurement, from any device ([the client](client.md)).
- **Production only.** The cron exists only in the production environment, so preview sends nothing.

## Failure Modes

| Failure                                            | What handles it                                                                          |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| The push service answers 404 or 410                | The subscription is deleted, so the device stops being tried                             |
| Any other push failure                             | Logged with a job tag and not retried; the other devices and accounts still get theirs   |
| One account's work throws                          | It is logged and the loop continues with the next account                                |
| The job misses a minute                            | That reminder is skipped for the day; nothing catches up                                 |
| Notification permission denied or push unsupported | The switch stays off, with a line saying why; the account's other devices are unaffected |
| A VAPID key is missing                             | The deploy stops before migrating                                                        |

## Known Limits

- No weekday choice or snooze.
- The job sends one push at a time, so many accounts due in the same minute are the first thing to strain it; see Scaling Limits in the [overview](overview.md#scaling-limits).
- A real push can be checked only on a device with the installed app, in production.
- iOS delivers push only to the installed app.
