# Database

The D1 (SQLite) schema: what each table holds, how the tables relate, which unique keys the write rules depend on, and the lifecycle of each status column. What a measurement means (fields, limits, derived values, weekly rules, CSV) is in [Measurements](measurements.md); why SQL stays behind repositories is in the [architecture overview](../architecture/overview.md#data-model). The [diagram](#diagram) lists every column with its type, checked against the migrations by `tests/api/database-doc.test.ts`; the source of truth is `apps/api/src/db/schema.ts`, from which the migrations in `infra/migrations/` are generated ([ADR 0060](../decisions/0060-drizzle-for-d1-queries-and-generated-migrations.md)), and defaults live only there and in the migrations.

## Conventions

- **Ids** are random UUIDs in text columns (`crypto.randomUUID()` in the repositories). `user_identities` is keyed by the provider's own account id instead, and `sessions` by a hash of the cookie's id. `api_tokens` has a UUID id and stores a hash of the token, like `sessions`. `push_subscriptions`, `goals` and `water_containers` have a UUID id too; `water_logs` keeps the id its client made, unique per user.
- **Timestamps** are ISO 8601 UTC strings in `*_at` text columns, so comparing them as text compares them in time; dates (`measurements.date`) are `YYYY-MM-DD`.
- **Every row belongs to a user.** Each table references `users(id)` with `ON DELETE CASCADE`, so deleting a user deletes their identities, sessions, measurements (and with them their joint pain), API tokens, push subscriptions, goals, water containers and water logs ([ADR 0044](../decisions/0044-multi-user-accounts-with-oauth-sign-in.md)). Every measurement, API token, push subscription, goal, water container and water log query filters by `user_id` (`measurement_joint_pain` has no `user_id`: its queries go through the measurement that owns the row, [ADR 0058](../decisions/0058-joint-pain-per-joint.md)), except the daily reminder, water reminder and weekly summary jobs, which read across users on purpose.
- **Rows are hard-deleted.** No table has a soft-delete column: a deleted measurement, an ended or expired session and a revoked API token and a push subscription (every notification turned off, signed out, or refused by the push service), a water container and a water log are removed, and so is a deleted account with everything it owns ([ADR 0071](../decisions/0071-delete-accounts-for-real.md)). A goal is the exception: ending it keeps the row with an `end_date`, and only a goal that started today is deleted instead (see [Lifecycles](#lifecycles)).
- **Enumerations are checked in TypeScript, not by the database.** `user_identities.provider` is plain text with no `CHECK` constraint; its values are listed under [Lifecycles](#lifecycles).

## Diagram

The diagram lists every column, with its SQL type and `nullable` when it accepts null; `tests/api/database-doc.test.ts` fails when it and the migrated schema disagree.

```mermaid
erDiagram
    users ||--o{ user_identities : "signs in through"
    users ||--o{ sessions : "holds"
    users ||--o{ measurements : "records"
    users ||--o{ api_tokens : "creates"
    users ||--o{ push_subscriptions : "subscribes"
    users ||--o{ goals : "sets"
    users ||--o{ water_containers : "keeps"
    users ||--o{ water_logs : "drinks"
    measurements ||--o{ measurement_joint_pain : "records pain in"

    users {
        text id PK
        text display_name
        text email "nullable"
        text created_at
        text updated_at
        real height_cm "nullable"
        text time_zone "nullable"
        text reminder_time "nullable"
        text measurement_fields "nullable"
        text language "en, pt-BR or es; default pt-BR"
        text weight_unit "kg or lb; default kg"
        text length_unit "cm or in; default cm"
        integer water_enabled "0 or 1; default 0"
        integer water_target_ml "nullable"
        text water_stop_time "nullable"
    }
    user_identities {
        text provider PK
        text provider_user_id PK
        text user_id FK
        text email "nullable"
        text created_at
    }
    sessions {
        text id_hash PK
        text user_id FK
        text expires_at
        text max_expires_at
        text created_at
    }
    measurements {
        text id PK
        text user_id FK, UK
        text date UK
        real weight_kg
        real body_fat_percentage "nullable"
        real muscle_percentage "nullable"
        integer resting_metabolism_kcal "nullable"
        real waist_cm "nullable"
        real sleep_hours "nullable"
        integer disposition "nullable"
        integer energy "nullable"
        integer alcohol "nullable"
        integer off_protocol "nullable"
        integer sick "nullable"
        text notes "nullable"
        text created_at
        text updated_at
    }
    measurement_joint_pain {
        text measurement_id PK, FK
        text joint PK
        integer level
    }
    api_tokens {
        text id PK
        text user_id FK, UK
        text name UK
        text token_hash UK
        text last_four
        text created_at
        text last_used_at "nullable"
    }
    push_subscriptions {
        text id PK
        text user_id FK
        text endpoint UK
        text p256dh
        text auth
        text created_at
        integer daily_reminder
        integer water_reminder
        integer weekly_summary
    }
    goals {
        text id PK
        text user_id FK, UK
        text type
        real target_weight_kg
        real tolerance_kg "nullable"
        text deadline "nullable"
        real weekly_rate_kg "nullable"
        real target_body_fat_percentage "nullable"
        real target_muscle_percentage "nullable"
        real target_waist_cm "nullable"
        real start_weight_kg
        real start_body_fat_percentage "nullable"
        real start_muscle_percentage "nullable"
        real start_waist_cm "nullable"
        text start_date
        text end_date "nullable"
        text created_at
        text updated_at
    }
    water_containers {
        text id PK
        text user_id FK, UK
        text name UK
        integer capacity_ml
        integer is_default "0 or 1"
        text created_at
        text updated_at
    }
    water_logs {
        text id PK
        text user_id PK, FK
        integer amount_ml
        text logged_at
        text date
        text created_at
    }
```

`UK` marks a column that is part of a unique key; the keys, including composite ones, are listed under [Unique Keys](#unique-keys).

## Tables

| Table                    | One row per                     | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                  | account                         | The display name and the email (nullable), refreshed from the provider on every sign-in; the email changes only to one the provider verified. The height in cm (null until set in Settings, BMI is null meanwhile) and the IANA time zone the device last reported (null until the first sync, read as `America/Sao_Paulo`) ([ADR 0046](../decisions/0046-per-user-height-and-device-time-zone.md)). `measurement_fields` is a JSON array of the optional measurement fields the account shows; NULL means the default set, which leaves out the four body-state fields and `jointPain`, and screens hide the rest without touching stored values ([ADR 0052](../decisions/0052-hideable-optional-measurement-fields.md)). `language` is `en`, `pt-BR` or `es`, the language of the account's screens ([ADR 0056](../decisions/0056-english-base-language-with-pt-br-and-es-translations.md)); the column default `pt-BR` is what the migration gave accounts that existed before it, and every new account stores its language explicitly. `weight_unit` (`kg` or `lb`) and `length_unit` (`cm` or `in`) are the units the account's screens show and accept; they default to metric and only change display, since measurements and height stay in kg and cm ([ADR 0057](../decisions/0057-per-account-weight-and-length-units.md)). `water_enabled` is the account's Water switch (off by default; off keeps every container, log and setting), `water_target_ml` the daily target and `water_stop_time` the `HH:MM` the Drinking window ends; both stay NULL until Water is first turned on, which fills them and creates the first container ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)). |
| `user_identities`        | provider account that signed in | Which user a provider account maps to, with the email the provider verified (else null). A new identity joins the user of an existing identity with the same email. A user can have one identity per provider.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `sessions`               | signed-in browser               | The SHA-256 (hex) of the cookie's random id, never the id itself, plus the expiry and the hard limit on renewal ([auth](../architecture/auth-and-sessions.md)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `measurements`           | user and date                   | One day's body metrics: weight plus the optional metrics and notes described in [Measurements](measurements.md#fields); the `off_protocol` and `sick` flags hold 1 or NULL, never 0 ([ADR 0053](../decisions/0053-body-state-measurement-fields.md)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `measurement_joint_pain` | joint recorded on a measurement | The pain level 1–5 of the last 24 hours of one joint of a catalog key ([ADR 0058](../decisions/0058-joint-pain-per-joint.md)); a joint without a row is not recorded. Saving a measurement replaces its rows with the joints sent, and deleting the measurement cascades.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `api_tokens`             | personal API token              | The user's name for the token, the SHA-256 (hex) of the token and its last four characters, never the token itself, and when it was created and last used.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `goals`                  | goal version                    | One version of a user's weight goal ([ADR 0054](../decisions/0054-weight-goal-with-optional-secondary-targets.md)): the type, the target weight, the tolerance (Manter only), the deadline or the weekly rate, the optional body fat, muscle and waist targets, the start references of weight and of each target, and the validity period (`start_date` to `end_date`, null while active). Start references are stored so a goal reads the same whatever is recorded later.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `water_containers`       | named drink size                | The name and the capacity in ml of one of a user's one to six containers, and whether it is the default ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)). The rules (1–30 character names unique ignoring case, 10–3,000 ml, the last one can't be deleted, deleting the default promotes the smallest) are enforced by the water service, not by constraints.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `water_logs`             | drink                           | One drink, or a removal when the amount is negative: the amount in ml (copied, so editing or deleting a container never rewrites it), the device's `logged_at` instant and the `date` it fell on in the account's time zone when the row was written, which a later zone change never moves. The id is made by the client, so `PUT /api/water/logs/:id` is idempotent. A log is never updated, only deleted by Undo, and a date's amounts never sum below 0.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `push_subscriptions`     | device with a notification on   | The push service endpoint and the keys to encrypt a message for it ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md)), with one flag per notification type, `daily_reminder`, `water_reminder` and `weekly_summary` ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md), [ADR 0072](../decisions/0072-weekly-goal-summary-via-web-push.md)); a device has a row exactly while any is on. The reminder time itself is `users.reminder_time`, shared by the account's devices.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

## Unique Keys

The write rules lean on these keys: a write that would duplicate one updates the existing row instead, so saving a date again or re-importing a CSV changes values rather than adding rows.

| Table                    | Unique key                                 | Guarantees                                                                                                               |
| ------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `user_identities`        | `provider, provider_user_id` (primary key) | A provider account maps to one user; signing in again finds it and refreshes the profile.                                |
| `measurements`           | `user_id, date`                            | One measurement per date per user; saving a date that has one edits it, and CSV import upserts by date.                  |
| `measurement_joint_pain` | `measurement_id, joint` (primary key)      | A measurement holds at most one level per joint.                                                                         |
| `api_tokens`             | `user_id, name`                            | A user's token names are unique; creating a token with a name the user already has is rejected.                          |
| `api_tokens`             | `token_hash`                               | A token resolves to exactly one row, and so to one user.                                                                 |
| `goals`                  | `user_id` where `end_date IS NULL`         | A user has at most one active goal; a partial unique index, so any number of ended goals can sit beside it.              |
| `water_containers`       | `user_id, name`                            | A user's container names are unique (the service also compares them ignoring case).                                      |
| `water_containers`       | `user_id` where `is_default = 1`           | A user has at most one default container; a partial unique index, so any number of other containers can sit beside it.   |
| `water_logs`             | `user_id, id` (primary key)                | A client id is one log per user; replaying a `PUT` leaves the first row, and another user's identical id is its own log. |
| `push_subscriptions`     | `endpoint`                                 | An endpoint is one device and belongs to one account; subscribing again from another account moves it.                   |

## Lifecycles

| Column                     | Values                           | Transitions                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user_identities.provider` | `github`, `google`, `dev`, `e2e` | Set once on first sign-in. `dev` is the local passwordless user, signed in only where `DEV_LOGIN_ENABLED` is `true`. `e2e` is written only by `POST /api/test/session` in the local `e2e` Worker.                                                                                                                                                                                  |
| `sessions.expires_at`      | a timestamp                      | Sign-in sets it 30 days out. A request in the session's last 7 days moves it to 30 days from now, never past `max_expires_at` (180 days after sign-in). A request that arrives after it deletes the row, and every sign-in sweeps expired rows, so no cron is needed. Signing out, or signing in again from the same browser, deletes the row.                                     |
| `goals.type`               | `lose`, `gain`, `maintain`       | Set when a version is created; changing the type opens a new version like any other change.                                                                                                                                                                                                                                                                                        |
| `goals.end_date`           | null or a date                   | Null while the goal is active. Saving changed targets with a later start sets the active one's `end_date` to the day before that start and inserts a new one from it; any other change overwrites it. Ending a goal sets `end_date` to yesterday, or deletes the row when it started today. The app never ends a goal on its own, and reaching the target is computed, not stored. |

## Changing the Schema

Edit `apps/api/src/db/schema.ts` (the only hand-written definition of the database), run `npm run db:generate -- --name <snake_case_name>` to write the migration into `infra/migrations/`, and read the generated SQL before committing it (drizzle-kit may recreate a table for some SQLite changes). Never edit an applied migration. Update the repository in `apps/api/src/db/repositories/` when it needs the change, and this page in the same change when a table, a relation, a unique key or an enumeration value changes, and [Measurements](measurements.md) when a measurement field or rule changes. `npm run db:check` validates the generated files, and `tests/api/schema.test.ts` fails when `schema.ts` and the migrations disagree.
