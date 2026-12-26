# API Contract

The HTTP surface: who may call each route, how errors look and the behavior a schema can't express. Request and response bodies are defined by the schemas in [`contracts/`](../../contracts/), which the endpoint table below names per route; `tests/api/contracts.ts` registers each route's response contract and checks every body against it. The conventions for adding or changing a route are in [`apps/api/AGENTS.md`](../../apps/api/AGENTS.md).

## Base Rules

All data routes require a session (see [Auth](#auth)), except `/api/collector/*` and `/mcp`, which require a personal API token instead (see [Collector](#collector) and [MCP](#mcp)), and the public pages `/api/health` and `/import-format.md` (see [Import Format](#import-format)). The API is served under `/api/*` on the same origin as the web app, so it sends no CORS headers; unknown `/api/*` routes return a JSON `NotFoundError` with status 404. The only routes outside `/api/*` are `/import-format.md` and `/mcp`.

All data is scoped to the signed-in user: each route reads and writes only that user's rows, and another user's id answers the same 404 as an unknown one. Dates are `YYYY-MM-DD`, and "today" and a week are in the user's time zone.

## Errors

Every error response is a `SerializedAppError` ([`contracts/http.ts`](../../contracts/http.ts)): `name` (the error class), `statusCode`, `code`, optional `params`, `message` and `action`. Clients translate by `code` (and `params`), never by `message`/`action`, which are English developer text. `params` holds raw, locale-neutral values: numbers as numbers, dates as `YYYY-MM-DD` and metrics as stable keys (`bodyFat`, `muscle`, `waist`). An unexpected failure answers a generic 500 that never carries the cause.

```json
{
  "action": "Sign in again to continue.",
  "code": "SESSION_INVALID",
  "message": "Invalid or expired session.",
  "name": "UnauthorizedError",
  "statusCode": 401
}
```

| Status | Error                   | When                                                                          |
| ------ | ----------------------- | ----------------------------------------------------------------------------- |
| 400    | `ValidationError`       | A body, query or path parameter breaks a rule.                                |
| 401    | `UnauthorizedError`     | The session or API token is missing, unknown or expired.                      |
| 404    | `NotFoundError`         | An unknown route, a record that isn't the caller's, or a disabled test route. |
| 405    | `MethodNotAllowedError` | A method the route doesn't take (the MCP SDK answers it).                     |
| 500    | `InternalServerError`   | An unexpected failure.                                                        |
| 503    | `ServiceError`          | A dependency is unavailable.                                                  |

### Error Codes

Every code is in the `ErrorCode` enum of [`contracts/http.ts`](../../contracts/http.ts).

| Code                                   | Status | When                                                                                 | Params                          |
| -------------------------------------- | ------ | ------------------------------------------------------------------------------------ | ------------------------------- |
| `INTERNAL_ERROR`                       | 500    | An unexpected failure.                                                               |                                 |
| `SERVICE_UNAVAILABLE`                  | 503    | A dependency is unavailable.                                                         |                                 |
| `METHOD_NOT_ALLOWED`                   | 405    | A method the route doesn't take.                                                     |                                 |
| `VALIDATION_FAILED`                    | 400    | Default of a `ValidationError` raised without a more specific code.                  |                                 |
| `RESOURCE_NOT_FOUND`                   | 404    | Default of a `NotFoundError` raised without a more specific code.                    |                                 |
| `ROUTE_NOT_FOUND`                      | 404    | An unknown route, or the dev login route when it is disabled.                        |                                 |
| `SESSION_INVALID`                      | 401    | The session cookie is missing, unknown or expired.                                   |                                 |
| `API_TOKEN_INVALID`                    | 401    | The `Authorization: Bearer` API token is missing, unknown or revoked.                |                                 |
| `DUPLICATE_API_TOKEN_NAME`             | 400    | The user already has a token with that name.                                         |                                 |
| `INVALID_API_TOKEN_NAME`               | 400    | The token name is empty, blank, not a string or too long.                            | `max`                           |
| `API_TOKEN_LIMIT_REACHED`              | 400    | The user already has the maximum number of tokens.                                   | `max`                           |
| `INVALID_DATE`                         | 400    | A date in the path or query is malformed or not a real calendar date.                |                                 |
| `INVALID_GOALS_RANGE`                  | 400    | `from` is after `to` in `GET /api/goals`.                                            |                                 |
| `INVALID_GOAL_START_DATE`              | 400    | `GET /api/goal` got a `startDate` that is malformed or after today.                  |                                 |
| `INVALID_MEASUREMENT_ID`               | 400    | The measurement id in the path is malformed.                                         |                                 |
| `INVALID_MEASUREMENT_INPUT`            | 400    | A measurement body breaks a rule.                                                    |                                 |
| `INVALID_MEASUREMENTS_QUERY`           | 400    | The measurement list query breaks a rule.                                            |                                 |
| `INVALID_PROFILE_INPUT`                | 400    | A profile body breaks a rule.                                                        |                                 |
| `INVALID_PUSH_SUBSCRIPTION`            | 400    | A push subscription body is malformed.                                               |                                 |
| `INVALID_WATER_CONTAINER`              | 400    | A container body breaks a rule (name, capacity or no field to change).               |                                 |
| `INVALID_WATER_LOG`                    | 400    | A water log id or body breaks a rule (id, amount or `loggedAt`).                     |                                 |
| `INVALID_WATER_WINDOW`                 | 400    | With Water on, the stop time is at or before the reminder time.                      |                                 |
| `WATER_CONTAINER_LIMIT_REACHED`        | 400    | The user already has 6 containers.                                                   | `max`                           |
| `WATER_CONTAINER_NAME_TAKEN`           | 400    | The user already has a container with that name, ignoring case.                      |                                 |
| `WATER_LAST_CONTAINER`                 | 400    | The last container can't be deleted.                                                 |                                 |
| `WATER_LOG_TIME_OUT_OF_RANGE`          | 400    | `loggedAt` is over 7 days back or over 5 minutes ahead.                              | `maxAgeDays`, `maxAheadMinutes` |
| `WATER_TOTAL_BELOW_ZERO`               | 400    | A negative log, or deleting a positive one, would take a date's water total below 0. |                                 |
| `API_TOKEN_NOT_FOUND`                  | 404    | The token to revoke isn't the caller's or doesn't exist.                             |                                 |
| `GOAL_NOT_FOUND`                       | 404    | The caller has no active goal to end.                                                |                                 |
| `MEASUREMENT_NOT_FOUND`                | 404    | The measurement isn't the caller's or doesn't exist.                                 |                                 |
| `WATER_CONTAINER_NOT_FOUND`            | 404    | The container isn't the caller's or doesn't exist.                                   |                                 |
| `WATER_LOG_NOT_FOUND`                  | 404    | The water log isn't the caller's or doesn't exist.                                   |                                 |
| `CSV_FILE_REQUIRED`                    | 400    | The import request has no `file` field.                                              |                                 |
| `CSV_EMPTY`                            | 400    | The CSV file is empty.                                                               |                                 |
| `CSV_UNREADABLE`                       | 400    | The CSV can't be parsed (an unclosed quote).                                         |                                 |
| `CSV_MISSING_COLUMN`                   | 400    | The `date` or weight column is missing.                                              | `column`, `alternative`         |
| `CSV_DUPLICATE_COLUMN`                 | 400    | Two headers map to the same field.                                                   | `first`, `second`               |
| `CSV_NO_VALID_ROWS`                    | 400    | Nothing valid is left to write.                                                      |                                 |
| `CSV_INVALID_ROWS`                     | 400    | The file has invalid rows and `skipInvalid` is not true.                             | `count`                         |
| `GOAL_TYPE_REQUIRED`                   | 400    | `type` isn't `lose`, `gain` or `maintain`.                                           |                                 |
| `GOAL_TARGET_WEIGHT_REQUIRED`          | 400    | `targetWeightKg` is missing or not a number.                                         |                                 |
| `GOAL_TARGET_WEIGHT_OUT_OF_RANGE`      | 400    | `targetWeightKg` is outside the weight limits.                                       | `min`, `max`                    |
| `GOAL_TOLERANCE_INVALID`               | 400    | `maintain` without a `toleranceKg` above zero.                                       |                                 |
| `GOAL_MAINTAIN_HAS_PACE`               | 400    | `maintain` with a `deadline` or `weeklyRateKg`.                                      |                                 |
| `GOAL_DEADLINE_AND_RATE_BOTH_SET`      | 400    | Both `deadline` and `weeklyRateKg` are set.                                          |                                 |
| `GOAL_DEADLINE_INVALID`                | 400    | `deadline` isn't a date.                                                             |                                 |
| `GOAL_DEADLINE_NOT_FUTURE`             | 400    | `deadline` isn't after today (the saved deadline is exempt).                         |                                 |
| `GOAL_WEEKLY_RATE_INVALID`             | 400    | `weeklyRateKg` isn't a number above zero.                                            |                                 |
| `GOAL_WEEKLY_RATE_TOO_SMALL`           | 400    | `weeklyRateKg` is below the minimum.                                                 | `min`                           |
| `GOAL_SECONDARY_TARGET_OUT_OF_RANGE`   | 400    | A secondary target is outside its metric's limits.                                   | `metric`, `min`, `max`          |
| `GOAL_START_DATE_INVALID`              | 400    | `startDate` isn't a date.                                                            |                                 |
| `GOAL_START_DATE_IN_FUTURE`            | 400    | `startDate` is after today.                                                          |                                 |
| `GOAL_START_BEFORE_FIRST_WEIGHT`       | 400    | `startDate` is before the first weight record.                                       | `date` (earliest start)         |
| `GOAL_START_BEFORE_PREVIOUS_GOAL_END`  | 400    | `startDate` is not after the previous goal's end.                                    | `date` (that end date)          |
| `GOAL_START_AFTER_DEADLINE`            | 400    | The goal doesn't start before its `deadline`.                                        |                                 |
| `GOAL_NO_WEIGHT_RECORD`                | 400    | There is no weight record up to the start date.                                      |                                 |
| `GOAL_LOSE_TARGET_NOT_BELOW_CURRENT`   | 400    | A `lose` target isn't below the start weight.                                        | `current`                       |
| `GOAL_GAIN_TARGET_NOT_ABOVE_CURRENT`   | 400    | A `gain` target isn't above the start weight.                                        | `current`                       |
| `GOAL_SECONDARY_TARGET_EQUALS_CURRENT` | 400    | A secondary target equals its start reference.                                       | `metric`, `current`             |

An invalid request changes nothing.

## Endpoints

Auth is `none` (public), `session` (the `weekilo_session` cookie) or `token` (`Authorization: Bearer`). Success bodies are the named contracts; a route without one answers a redirect, HTML, CSV, Markdown or MCP's own protocol. Every error status is a `SerializedAppError` with a `code` from [Error Codes](#error-codes). `OkResponse` is `{ "ok": true }`.

| Route                                   | Auth    | Request                                                    | Response 200                                                       |
| --------------------------------------- | ------- | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| `GET /api/health`                       | none    |                                                            | [`OkResponse`](../../contracts/http.ts)                            |
| `GET /import-format.md`                 | none    |                                                            | Markdown ([Import Format](#import-format))                         |
| `ALL /mcp`                              | token   | MCP JSON-RPC                                               | MCP ([MCP](#mcp))                                                  |
| `GET /api/auth/github`                  | none    |                                                            | redirect                                                           |
| `GET /api/auth/github/callback`         | none    |                                                            | HTML page or redirect                                              |
| `GET /api/auth/google`                  | none    |                                                            | redirect                                                           |
| `GET /api/auth/google/callback`         | none    |                                                            | HTML page or redirect                                              |
| `GET /api/auth/session`                 | session |                                                            | [`SessionResponse`](../../contracts/auth.ts)                       |
| `POST /api/auth/logout`                 | none    |                                                            | [`OkResponse`](../../contracts/http.ts)                            |
| `POST /api/auth/dev-login`              | none    |                                                            | [`SessionResponse`](../../contracts/auth.ts)                       |
| `GET /api/collector/measurements`       | token   | query `from`, `to`                                         | [`CollectorMeasurementsResponse`](../../contracts/measurements.ts) |
| `GET /api/collector/water`              | token   | query `from`, `to`                                         | [`CollectorWaterResponse`](../../contracts/water.ts)               |
| `GET /api/measurements`                 | session | [`MeasurementListQuery`](../../contracts/measurements.ts)  | [`MeasurementListResponse`](../../contracts/measurements.ts)       |
| `GET /api/measurements/by-date/:date`   | session |                                                            | [`MeasurementLookup`](../../contracts/measurements.ts)             |
| `PUT /api/measurements/by-date/:date`   | session | [`MeasurementInput`](../../contracts/measurements.ts)      | [`MeasurementSaveResponse`](../../contracts/measurements.ts)       |
| `DELETE /api/measurements/:id`          | session |                                                            | [`OkResponse`](../../contracts/http.ts)                            |
| `GET /api/dashboard/weekly`             | session |                                                            | [`WeeklyDashboard`](../../contracts/dashboard.ts)                  |
| `GET /api/goal`                         | session | query `startDate`                                          | [`GoalResponse`](../../contracts/goals.ts)                         |
| `PUT /api/goal`                         | session | [`GoalInput`](../../contracts/goals.ts)                    | [`GoalSaveResponse`](../../contracts/goals.ts)                     |
| `DELETE /api/goal`                      | session |                                                            | [`OkResponse`](../../contracts/http.ts)                            |
| `GET /api/goals`                        | session | query `from`, `to`                                         | [`GoalListResponse`](../../contracts/goals.ts)                     |
| `GET /api/history/weeks`                | session | query `before`                                             | [`HistoryWeeksPage`](../../contracts/history.ts)                   |
| `GET /api/trends`                       | session |                                                            | [`TrendsResponse`](../../contracts/trends.ts)                      |
| `GET /api/export/csv`                   | session |                                                            | CSV ([CSV Export](#csv-export))                                    |
| `POST /api/import/csv/preview`          | session | multipart `file`                                           | [`CsvImportPreview`](../../contracts/measurements.ts)              |
| `POST /api/import/csv`                  | session | multipart `file`, `skipInvalid`                            | [`CsvImportResult`](../../contracts/measurements.ts)               |
| `PATCH /api/me`                         | session | [`UpdateProfileRequest`](../../contracts/auth.ts)          | [`SessionResponse`](../../contracts/auth.ts)                       |
| `DELETE /api/me`                        | session |                                                            | [`OkResponse`](../../contracts/http.ts)                            |
| `GET /api/push/vapid-public-key`        | session |                                                            | [`VapidPublicKeyResponse`](../../contracts/push.ts)                |
| `POST /api/push-subscriptions`          | session | [`PushSubscriptionRequest`](../../contracts/push.ts)       | [`PushSubscriptionResponse`](../../contracts/push.ts)              |
| `DELETE /api/push-subscriptions`        | session | [`DeletePushSubscriptionRequest`](../../contracts/push.ts) | [`OkResponse`](../../contracts/http.ts)                            |
| `GET /api/water/containers`             | session |                                                            | [`WaterContainerListResponse`](../../contracts/water.ts)           |
| `POST /api/water/containers`            | session | [`WaterContainerInput`](../../contracts/water.ts)          | `201` [`WaterContainerResponse`](../../contracts/water.ts)         |
| `PATCH /api/water/containers/:id`       | session | [`WaterContainerUpdate`](../../contracts/water.ts)         | [`WaterContainerResponse`](../../contracts/water.ts)               |
| `DELETE /api/water/containers/:id`      | session |                                                            | [`OkResponse`](../../contracts/http.ts)                            |
| `PUT /api/water/containers/:id/default` | session |                                                            | [`OkResponse`](../../contracts/http.ts)                            |
| `PUT /api/water/logs/:id`               | session | [`WaterLogInput`](../../contracts/water.ts)                | [`WaterLogResponse`](../../contracts/water.ts)                     |
| `DELETE /api/water/logs/:id`            | session |                                                            | [`OkResponse`](../../contracts/http.ts)                            |
| `GET /api/water/today`                  | session |                                                            | [`WaterTodayResponse`](../../contracts/water.ts)                   |
| `GET /api/tokens`                       | session |                                                            | [`ApiTokenListResponse`](../../contracts/api-tokens.ts)            |
| `POST /api/tokens`                      | session | [`CreateApiTokenRequest`](../../contracts/api-tokens.ts)   | `201` [`CreateApiTokenResponse`](../../contracts/api-tokens.ts)    |
| `DELETE /api/tokens/:id`                | session |                                                            | [`OkResponse`](../../contracts/http.ts)                            |

## Import Format

### GET /import-format.md

Public (no session, no cookie) Markdown page written as instructions for an agent that converts a spreadsheet into a CSV the [importer](#csv-import) accepts. It is rendered from the importer's own column table (`CSV_COLUMNS`, in the export's column order) and limits (`MEASUREMENT_LIMITS`), plus a per-field type, unit and description, so it always matches the code. The page is English throughout; the accepted aliases it lists (pt-BR headers, the `sim` flag token) are data. The agent never asks during the conversion: it extracts only the schema's data, never invents a value, drops a whole row whose value is loose or doesn't fit (ranges, text in a number, ambiguous day/month order, every row of a repeated date), uses the current year for a date without one, and hands back the CSV with a list of what it ignored. A "Flag fields" section explains the `off_protocol` and `sick` flags: `1`, `true`, `sim` or `x` set one, and a CSV can't clear it. A "Joint pain" section explains the `joint_pain_*` columns: `1` to `5`, empty for no pain (never `0`), and an empty cell keeps the stored level.

The response is `200` with `content-type: text/markdown; charset=utf-8` and no explicit cache header. The path is outside `/api/*`, so `/import-format.md` is listed in `run_worker_first` in every `[env.*.assets]` config (production, preview and the local-only e2e) (otherwise the SPA fallback answers with `index.html`) and proxied by Vite in development.

## Auth

Every route outside `/api/auth/*`, `/api/health` and `/import-format.md` needs the `weekilo_session` cookie and answers a missing, unknown or expired session with the 401 above. A session lasts 30 days, is renewed (and its cookie re-sent) on a request in its last 7 days, and ends at most 180 days after sign-in.

A write (`POST`, `PUT`, `PATCH`, `DELETE`) to a session route, and `POST /api/auth/logout`, answers 403 with a plain `Forbidden` body when it is form-encoded or `text/plain` (or has no `Content-Type`) and the browser marks it neither `Sec-Fetch-Site: same-origin` nor `Origin:` the app's own origin (Hono's `csrf` middleware). A JSON write needs a CORS preflight, which the API never grants, so it isn't checked. The session check runs first, so a write without a session still answers 401.

### GET /api/auth/github

Starts the GitHub sign-in. Takes an optional `language` query parameter (`en`, `pt-BR` or `es`): the device language the web resolved, which a new account is created with. An absent or unknown value means `en`, and an existing account keeps its stored language. Sets a 10-minute `weekilo_github_oauth` cookie on `Path=/api/auth/github` holding the `state`, PKCE `code_verifier` and that language, then answers 302 to `https://github.com/login/oauth/authorize` with `client_id`, `redirect_uri` (`<origin>/api/auth/github/callback`), `scope=read:user user:email`, `state` and an `S256` `code_challenge`.

### GET /api/auth/github/callback

GitHub's redirect target. Clears the flow cookie in every case.

- **Success:** creates the GitHub identity on the first sign-in, joined to an existing user by verified email ([Account linking](#account-linking)) or with a new user, or refreshes the display name (`name`, else `login`) and the email (the primary one when verified; an unverified one keeps the user's current email) on later ones. Sets the session cookie and answers 200 with an HTML page that redirects to `/`.
- **Failure:** sets no session and answers 302 to the login screen with an error code:

| Redirect           | When                                                          |
| ------------------ | ------------------------------------------------------------- |
| `/?error=declined` | The user cancelled on the provider (`error=access_denied`).   |
| `/?error=state`    | The flow cookie is missing or expired, or `state` mismatches. |
| `/?error=failed`   | The code exchange or the profile lookup failed.               |

### GET /api/auth/google

Starts the Google sign-in like `GET /api/auth/github`, with the same `language` parameter: a 10-minute `weekilo_google_oauth` cookie on `Path=/api/auth/google`, then a 302 to `https://accounts.google.com/o/oauth2/v2/auth` with `client_id`, `redirect_uri` (`<origin>/api/auth/google/callback`), `response_type=code`, `scope=openid email profile`, `state` and an `S256` `code_challenge`.

### GET /api/auth/google/callback

Google's redirect target, with the same success page and failure redirects as the GitHub callback. The profile comes from the ID token: `sub` identifies the identity, the display name is `name` (else the email, else "Google"), and the email is kept only when `email_verified` is true. An ID token issued for another client, or a token response without one, lands on `/?error=failed`.

### Account linking

The first sign-in with an identity whose verified email matches an existing identity's email (case-insensitively) adds it to that identity's user, so GitHub and Google open the same account; a user already holding an identity from the same provider is skipped. An identity without a verified email always creates a new user. A returning identity keeps its user.

### POST /api/auth/dev-login

Signs in as the local seed user (identity `dev`/`dev`, display name "Dev"), creating it on first use, and answers like `GET /api/auth/session`. Takes the same optional `language` query parameter as `GET /api/auth/github`, applied only when it creates the user. Exists only when the Worker has `DEV_LOGIN_ENABLED="true"`; everywhere else it answers the same 404 as an unknown route.

### POST /api/test/session

Test-only: exists only in the `e2e` Worker (`wrangler dev --env e2e`, used by `npm run test:e2e:api`), and every deployed environment answers the same 404 as an unknown route, so it is not in the endpoint table. Creates a new user (display name "E2E") owning the given measurements, starts its session, and answers like `GET /api/auth/session`. The body is a JSON object whose `measurements` is optional; each item takes a `date` (`YYYY-MM-DD`) plus the `PUT /api/measurements/by-date/:date` body, on distinct dates. A body that isn't a JSON object, or any invalid item, answers 400 with the same errors as that `PUT` and creates nothing (a later database failure can leave a partial seed, which only a fresh run's wiped D1 clears).

```json
{
  "measurements": [{ "date": "2026-06-09", "weightKg": 72.6 }]
}
```

### POST /api/auth/logout

Deletes the session row, so replaying the old cookie answers 401, and clears the cookie. Answers 200 with or without a session.

### GET /api/auth/session

Returns the signed-in user with the profile the app needs at start. `heightCm` is null until the user sets it in Settings, and BMI is null meanwhile. `timeZone` is the IANA zone the device last reported, null until the first sync; the API reads a null zone as `America/Sao_Paulo` ([ADR 0046](../decisions/0046-per-user-height-and-device-time-zone.md)). `reminderTime` is the local `HH:MM` of the daily logging reminder, null until the user picks one ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md)). `measurementFields` lists the optional fields the account shows (`OptionalMeasurementField`), in canonical order; until the user changes it in Settings it is the default set, which is every one of them except `energy`, `alcohol`, `jointPain`, `offProtocol` and `sick`, and the screens hide the rest. `language` is `en`, `pt-BR` or `es`: the language of the account's screens, `pt-BR` for every account that existed before it was added ([ADR 0056](../decisions/0056-english-base-language-with-pt-br-and-es-translations.md)). `weightUnit` (`kg` or `lb`) and `lengthUnit` (`cm` or `in`) are the units the screens show and accept weight, fat and muscle mass, waist and height in; both are metric until the user changes them, and storage and every other endpoint stay in kg and cm ([ADR 0057](../decisions/0057-per-account-weight-and-length-units.md)). `measurementFields` only affects display: the other endpoints, the CSV export, the collector and MCP keep returning every field ([ADR 0052](../decisions/0052-hideable-optional-measurement-fields.md), [ADR 0053](../decisions/0053-body-state-measurement-fields.md)).

## Profile

### PATCH /api/me

Updates the signed-in user's height, time zone, reminder time, enabled measurement fields, language, weight unit, length unit, Water switch, Water target, stop time, or any of them, and answers with the updated session user. The web app sends `timeZone` on start when the device's zone differs from the stored one.

- At least one of the ten fields; an absent field keeps its stored value.
- `heightCm` is a whole number from 50 to 250, or `null` to clear it.
- `timeZone` is an IANA zone name that Intl resolves, stored as sent so the app's next comparison with the device's spelling matches. UTC offsets such as `+03:00` are refused.
- `reminderTime` is a 24-hour `HH:MM` (`07:00`), or `null` to clear it. It belongs to the account and applies to every device that has the daily reminder on; it also starts the Water window.
- `measurementFields` replaces the whole list. Every item must be an `OptionalMeasurementField` key; `weightKg`, an unknown key, a non-string item, a non-array or `null` is refused. Duplicates collapse and the list is stored in canonical order. An empty list is valid and hides every optional field.
- `language` is `en`, `pt-BR` or `es`; it is the language the account's screens are shown in, shared by every device ([ADR 0056](../decisions/0056-english-base-language-with-pt-br-and-es-translations.md)). Any other value, including `null`, is refused.
- `weightUnit` is `kg` or `lb` and `lengthUnit` is `cm` or `in`; they change independently of each other and of the language. Any other value, including `null`, is refused. `heightCm` is still sent in cm, since the unit only changes how the app shows and collects it ([ADR 0057](../decisions/0057-per-account-weight-and-length-units.md)).
- `waterEnabled` is the account's Water switch; turning it off keeps containers, logs and settings. Turning it on fills what is missing: a target never set becomes the one sent, else 35 ml/kg × the latest weight rounded to 100 ml (2,500 ml with no weight); a stop time never set becomes the one sent, else `21:00`; and with no container yet, one 500 ml container named in the account's language is created. `waterTargetMl` is a whole number from 500 to 10,000 and `waterStopTime` a 24-hour `HH:MM`; neither takes `null` ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)).
- With Water on, a stop time at or before the reminder time (07:00 while unset) answers 400 `INVALID_WATER_WINDOW`, whichever of `waterStopTime`, `reminderTime` or `waterEnabled` the request changes.
- An invalid body answers 400 "Dados do perfil inválidos." and changes nothing.

### DELETE /api/me

Deletes the signed-in account and every row it owns, and clears the session cookie. Its other sessions and its API tokens answer 401 from the next request, and nothing can be restored ([ADR 0071](../decisions/0071-delete-accounts-for-real.md)).

## Goals

The user's weight goal with optional secondary targets, versioned by validity period (ADR 0054). "Yesterday" is also in the user's time zone, and no other route (the collector, CSV, `/mcp` besides `list_goals`) carries goals. In a `Goal`, `toleranceKg` is set only for `maintain`, at most one of `deadline` and `weeklyRateKg` is set, and `endDate` is `null` while the goal is active. The `start*` fields are the start references the server took when the version was created.

### GET /api/goal

Returns the active goal and the start reference a goal starting on the requested date would get. The optional query parameter `startDate` (`YYYY-MM-DD`, default today) must be a valid date that is not after today, otherwise the request is rejected with 400.

`goal` is `null` when the user has no active goal. `startReference` holds, per metric, the 7-day average ending on `startDate`, else the latest recorded value up to it, else (secondary metrics only) the first value after it, else `null`; a goal can't be saved with a `null` weight, while a secondary target with a `null` start is stored as is and tracked by distance only; `minStart` is the earliest start a goal may have, with its `reason`: `first_weight` for the date of the first record (weight is required, so every record has it) or `previous_goal` for the day after the latest closed goal ended, whichever is later; it is `null` with no record and no ended goal; when `startDate` is the active goal's own start, a metric with no record left falls back to the start value the goal stored, as saving there does; the Settings form checks the target's side against it and prefills Manter's target weight with it.

### PUT /api/goal

Creates the active goal or changes it. `type` is `lose`, `gain` or `maintain`. `toleranceKg`, `deadline`, `weeklyRateKg`, `targetBodyFatPercentage`, `targetMusclePercentage`, `targetWaistCm` and `startDate` are optional, and absent or `null` means unset.

- `targetWeightKg` is required and within the weight limit; each secondary target is within its metric's limit ([Measurements](measurements.md#fields)).
- `maintain` requires `toleranceKg` greater than zero and allows neither `deadline` nor `weeklyRateKg`. `toleranceKg` sent with `lose` or `gain` is ignored.
- `deadline` is a date after today, except that the active goal's own deadline is accepted once past so the goal stays editable, and it must fall after the goal's start; `weeklyRateKg` is at least 0.01 (the two-decimal precision of the form); sending both is rejected. There is no other bound on either.
- `startDate` defaults to today; it is rejected when after today or before `minStart` (see `GET /api/goal`), with a message naming that date and its reason, except the active goal's own start, which stays accepted after its first records are deleted. The server takes the start references on that date: per metric, the average of the 7 calendar days ending on it, else the latest recorded value up to it. With no weight record up to it the goal is rejected.
- `lose` needs a target below the start weight and `gain` above it. A secondary target must differ from its start reference and needs at least one record of that metric.
- With no active goal, the goal starts on `startDate`. When `startDate` is not after the active goal's start, or the sent targets and pace are identical to the active goal's, the active goal is overwritten in place with the new start date and references. When the sent targets and pace are identical and `startDate` is absent or equal to the active goal's start, it is returned unchanged, unless it started today: then it is overwritten, so its references pick up the day's records. Otherwise its `endDate` becomes the day before `startDate` and a new goal starts on `startDate`, in one transaction.
- A rejected request answers 400 with a `ValidationError` whose `code` (and `params`) names the rule that failed: one of the `GOAL_*` codes in [Error Codes](#error-codes).

### DELETE /api/goal

Ends the active goal and keeps it in the history: its `endDate` becomes yesterday. A goal that started today is deleted instead, since it would end before it started. Without an active goal it answers 404 `GOAL_NOT_FOUND`.

### GET /api/goals

Returns the goals whose validity overlaps the range, oldest start first. The MCP tool `list_goals` returns the same body. The optional query params are `from` and `to`.

- A goal overlaps when `startDate <= to` and (`endDate` is `null` or `endDate >= from`), so both bounds are inclusive and the active goal always matches an open or later `to`. An omitted bound is open; with neither, every goal is returned.
- A malformed or impossible date returns a 400 `ValidationError` with code `INVALID_DATE`, and `from` after `to` one with `INVALID_GOALS_RANGE`, unlike the collector, which returns an empty list.

## Push

Routes behind the Web Push notifications ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md), [ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md), [ADR 0072](../decisions/0072-weekly-goal-summary-via-web-push.md)). They touch only the caller's rows.

- `GET /api/push/vapid-public-key` returns the key the browser passes to `pushManager.subscribe` as `applicationServerKey`.
- `POST /api/push-subscriptions` stores this device's subscription so its notifications reach it, in the shape of `PushSubscription.toJSON()`; extra fields such as `expirationTime` are ignored. The optional booleans `dailyReminder`, `waterReminder` and `weeklySummary` turn a notification on or off for the device; an absent one keeps the stored value, and a new device that names none gets the daily reminder. It answers with the three flags, and a device left with all of them off is no longer stored. An endpoint is one device: posting it again refreshes its keys, and an endpoint stored under another account moves to the caller. `endpoint` is an https URL, and `keys.p256dh` and `keys.auth` are non-empty strings; an invalid body stores nothing and answers 400 "Inscrição de notificações inválida." (action "Ative o lembrete de novo e tente outra vez.").
- `DELETE /api/push-subscriptions` removes this device's subscription, which turns all its notifications off. An endpoint the caller doesn't hold changes nothing and still answers 200, so signing out never fails on a stale row. A missing or non-https `endpoint` answers the same 400 as `POST`.

## Water

Containers and logs of the account's water intake ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)); the switch, target and stop time are profile fields ([`PATCH /api/me`](#patch-apime)). The routes work whether Water is on or off: the switch hides the UI and the reminder, not the data. Amounts are in ml.

- `GET /api/water/containers` lists the caller's containers, the default first, then by capacity.
- `POST /api/water/containers` creates one from `name` (trimmed, 1 to 30 characters, unique among the caller's containers ignoring case) and `capacityMl` (a whole number from 10 to 3,000), answering 201. A user holds at most 6. The first container a user has is the default; later ones never take it over.
- `PATCH /api/water/containers/:id` renames or resizes with either field, at least one. Logs already written keep their amount.
- `PUT /api/water/containers/:id/default` makes the container the default and the previous default a regular one.
- `DELETE /api/water/containers/:id` deletes a container; the last one answers 400 `WATER_LAST_CONTAINER`. Deleting the default promotes the smallest remaining container (ties by name). Past logs keep their amount.
- `PUT /api/water/logs/:id` stores a drink under the id the client made (1 to 64 letters, digits, `_` or `-`) with `amountMl` (a nonzero whole number of 10 to 3,000 ml, negative to remove water) and `loggedAt`, the device's ISO 8601 UTC instant. It is idempotent: replaying an id leaves one log and answers the stored one, whose `date` is the local date at the first write, so a later time zone change never moves it. `loggedAt` is accepted from 7 days back to 5 minutes ahead of the server clock, otherwise 400 `WATER_LOG_TIME_OUT_OF_RANGE`. A negative amount that would take that local date's total below 0 answers 400 `WATER_TOTAL_BELOW_ZERO`; a replay of an existing id answers the stored log without that check. Logs can't be edited.
- `DELETE /api/water/logs/:id` removes the caller's log; an unknown id answers 404 `WATER_LOG_NOT_FOUND`, and deleting a positive log that would leave its date's total below 0 answers 400 `WATER_TOTAL_BELOW_ZERO`.
- `GET /api/water/today` returns the account's local date, its logs oldest first and their `totalMl`.

A malformed container or log answers 400 `INVALID_WATER_CONTAINER` or `INVALID_WATER_LOG`; another user's id answers the same 404 as an unknown one.

## Measurements

### GET /api/measurements

Lists measurements. The optional query params are `from` and `to` (dates) and `limit` and `offset` (`limit` is at most 100). `derived.bmi` uses the user's height and is `null` while it is unset; the same holds for every `bmi` below.

### GET /api/measurements/by-date/:date

Finds a measurement by date. `heightCm` is the user's height, or `null` while unset, so the Entry screen can recompute the BMI live while editing. An invalid date answers 400 `INVALID_DATE`, and a date without a record 404 "Medida não encontrada.".

### PUT /api/measurements/by-date/:date

Creates or updates the measurement for a date.

- `weightKg` is required.
- Other fields accept `number` or `null` (`notes` accepts a string or `null`); an omitted field is stored as `null`.
- `offProtocol` and `sick` accept `true`, `false`, `null` or an omitted value; `false`, `null` and omitted are all stored as `null`, so responses carry `true` or `null`. Any other type (a string, a number) is rejected with `INVALID_MEASUREMENT_INPUT`.
- Values outside the limits are rejected with the `INVALID_MEASUREMENT_INPUT` validation error (400): weight 20–300 kg, `bodyFatPercentage` and `musclePercentage` 1–80, `restingMetabolismKcal` 500–5000, `waistCm` 30–250, `sleepHours` 0–24, `disposition` an integer 1–5, `energy` an integer 1–5, `alcohol` an integer 0–3 (`0` none, `1` 1–2 doses, `2` 3–4, `3` 5 or more).
- `jointPain` is a map of `JointKey` to an integer pain level 1–5 of the last 24 hours ([ADR 0058](../decisions/0058-joint-pain-per-joint.md)). A `null` or omitted joint is not recorded, and omitting the map is the same as `{}`; an unknown key, a non-integer or a level outside 1–5 (0 included) is rejected with `INVALID_MEASUREMENT_INPUT`. Like every other field the PUT replaces: the stored joints become exactly the non-null entries sent, so a client sends back every joint it keeps. Responses carry a sparse map with only the recorded joints, `{}` when none.
- `notes` is trimmed; a blank string after trimming is stored as `null`.
- If the date already exists, update it; otherwise create it.

### DELETE /api/measurements/:id

Deletes a measurement.

## Dashboard

### GET /api/dashboard/weekly

Returns the weekly summaries of the current week and the previous week, with week date ranges and measurement counts so the UI can show the weekly registration count against the 7-day target.

Each week also returns its `recordedDates` (ascending `YYYY-MM-DD`) so the UI can draw the day dots; `measurementCount` is the recorded count. The weekly registration target is 7 (`0035-use-seven-day-weekly-target.md`) and the response carries no reliability label. Weekly averages include `waistCm`, `sleepHours`, `disposition`, `energy` and `alcohol`; the `offProtocol` and `sick` flags are never averaged, and a measurement flagged off-protocol still counts in every average (ADR 0053). `averages.jointPain` maps each joint with a level in the week to its average over the days that have one (two decimals); a joint without a level is absent, and the map is `{}` when no day holds joint pain (ADR 0058). `eventDays` counts the days of the week with an occurrence of each event metric (ADR 0073): `alcohol`, `offProtocol` and `sick` are numbers, 0 when there was none, and `jointPain` maps each joint with pain in the week to its `days` and `highestLevel`; it is `{}` when there was none. Home shows those counts in place of the alcohol and joint pain averages. The API returns raw averages and counts only; the UI computes variation (`0039-compute-weekly-variation-in-the-ui.md`).

`current` always represents the actual current week in the user's time zone (`America/Sao_Paulo` while none is stored), even when it has no records yet; the web UI reads `current` and `previous` only.

## History

### GET /api/history/weeks

Returns the weeks that have at least one record, newest first, for the History screen. A page holds 8 weeks and a week is never split across pages, so each week summary matches the one Home shows.

`before` (`YYYY-MM-DD`) excludes measurements on or after that date. To get the next older page, pass the `nextBefore` of the previous response; it is the `weekStartDate` of the last returned week when older records exist, otherwise `null`. An invalid date returns the `INVALID_DATE` validation error (400). `summary` has the same shape as a weekly dashboard week and `measurements` are the items of `GET /api/measurements`, newest first. An empty history returns no weeks and a `null` `nextBefore`.

## Trends

### GET /api/trends

Returns every measurement as one point, oldest first, for the Trends screen. It is not paged because the screen switches metric and period on the client, and `GET /api/measurements` caps `limit` at 100, which would break the "Tudo" period.

Every metric can be `null`; `jointPain` is the sparse map of the joints recorded that day (`{}` when none, ADR 0058); `offProtocol` and `sick` are `true` or `null`; `bmi` is derived from the user's height and is `null` while it is unset. No records return an empty `points`.

## CSV Export

### GET /api/export/csv

Downloads all measurements as CSV, in the canonical column format of [Measurements](measurements.md#csv-format).

- Includes all measurements ordered by date descending.
- Includes raw measurement fields and audit timestamps.
- Does not include internal database identifiers.
- Empty optional values are exported as empty cells; a set flag (`off_protocol`, `sick`) is exported as `1`.
- A text cell starting with `=`, `+`, `-`, `@`, tab or carriage return (in practice `notes`) gets a leading `'` so spreadsheets show it as text instead of running it as a formula; a text that already starts with `'` before one of those characters gets one more.
- Every catalog joint has a `joint_pain_<joint>` column (snake_case key, head to toe), holding the 1–5 level or empty when the joint is not recorded that day.

## CSV Import

Import is two steps over the same file: a preview that writes nothing, then the import. Both take a multipart upload with the CSV in a `file` field and re-validate the whole file; the second call never trusts the first.

### Supported Format

The agent-facing version of these rules is the public [Import Format](#import-format) page.

- Columns are identified by header name. Headers are normalized (lowercase, accents stripped, `_`, `-` and space equal, whitespace collapsed) and must then equal one alias exactly; there is no substring or fuzzy matching. Two headers that map to the same field reject the file.
- Only `date` and `weight_kg` are required. A column that is absent, or a cell that is empty, keeps the stored value of an existing record (ADR 0049), so an import never clears a field; an empty `weight_kg` is invalid only on a date with no record.
- Unknown columns (for example `IMC`) are ignored and listed in the preview; cells past the last header are ignored without being listed.
- The delimiter is `,` or `;`, detected from the header line. The encoding is UTF-8 (BOM stripped), falling back to Windows-1252.
- Dates are `YYYY-MM-DD` or `D/M/YYYY` (1-2 digit day and month, 4-digit year), may be mixed in one file and must be real calendar dates. `DD/MM` and 2-digit years are invalid.
- Numbers accept a dot or comma decimal (`72.5`, `72,5`). A dot is a thousands separator only in `resting_metabolism_kcal` (`1.696` is 1696). Values with units or symbols (`72,5 kg`, `14%`, `7h`) and ranges (`6-7`) are invalid.
- `off_protocol` and `sick` are flags: a trimmed, case-insensitive `1`, `true`, `sim` or `x` sets it, and any other non-empty value is a row error ("Valor inválido. Use 1, true, sim ou x para marcar, ou deixe a célula vazia."). An empty cell keeps the stored value, so a CSV can set a flag but never clear it.
- `joint_pain_<joint>` columns (`joint_pain_knee_right`, one per catalog joint) take an integer 1–5; `0` or any other value is a row error ("Fora do limite. Use um número inteiro de 1 a 5."), since no pain is an empty cell, not 0. An empty cell keeps the stored level, so a CSV can record a joint's pain but never clear it (ADR 0058, ADR 0049); a row with only joint cells counts as a measurement.
- Values follow the limits in [measurements](measurements.md#csv-format) and `domain/measurement.ts`; `notes` are trimmed and blank notes are stored as `null`; a leading `'` before `=`, `+`, `-`, `@`, tab or carriage return is the export's formula guard and is stripped, so an exported file imports back to the same notes.

The accepted headers of each field are listed on the public [Import Format](#import-format) page, which renders them from the importer's own column table (`CSV_COLUMNS`), so they never drift from the code.

### Row Classification

- A fully blank row is ignored.
- A row with a date and no recognized value is counted as "no measurement" and skipped; it is not an error.
- A row with any recognized value (including notes only) is valid only with a valid weight and valid values everywhere else.
- A date that repeats in the file makes the later row invalid, naming the earlier row.
- Row errors are `CsvImportRowError`: `row` counts records in the file, 1-based with the header as row 1, `column` is the header as written in the file, `value` the offending cell and `message` Portuguese text (row errors get codes in a later change).

### File-level Errors

Return 400 with the standard error shape and write nothing: `CSV_EMPTY`, `CSV_UNREADABLE`, `CSV_MISSING_COLUMN` (`column` names the missing one), `CSV_DUPLICATE_COLUMN` (two headers mapped to one field), `CSV_FILE_REQUIRED` (no `file` field) and, on the write route, `CSV_INVALID_ROWS` and `CSV_NO_VALID_ROWS`.

### POST /api/import/csv/preview

Validates the file and reports what the import would do, without writing.

- `period` spans the first and last valid date, and is `null` when no row is valid.
- `counts.invalid` counts rows, while `invalidRows` has one entry per invalid cell.
- `updatedDates` lists the valid dates that already have a record, ascending.

### POST /api/import/csv

Re-validates the file and writes every valid row in one D1 `batch()`, all or nothing. New dates are created; existing dates replace only the fields whose column is in the file. `created_at` is kept on update and `updated_at` is the import time, unless the file has those columns. The optional `skipInvalid=true` form field skips invalid rows; without it, a file with invalid rows answers 400 and writes nothing, like a file-level error.

## Personal API Tokens

Tokens an external client or agent uses instead of a browser session. These routes need the session cookie like every data route; a token in `Authorization: Bearer` doesn't authorize them, so a token never manages tokens.

A token is `bl_` followed by 32 random bytes in base64url (46 characters). The API stores only its SHA-256 and its last four characters, and returns the token itself only in the `POST` response.

- `GET /api/tokens` lists the caller's tokens, oldest first.
- `POST /api/tokens` creates a token. `name` is required, trimmed, at most 50 characters, and unique among the caller's tokens; a user holds at most 3 tokens, so creating another needs a revoke first. A rejected request answers 400 "Nome do token inválido." (missing, blank or too long), "Já existe um token com esse nome." or "Você já tem 3 tokens." (action "Revogue um token para criar outro.").
- `DELETE /api/tokens/:id` revokes a token by deleting it; the collector and `/mcp` reject it from the next request. An unknown id answers 404 "Token não encontrado.".

## Collector

### GET /api/collector/measurements

Returns the token owner's measurements as JSON for external clients and agents (ADR 0047).

#### Authentication

`Authorization: Bearer <personal API token>` (scheme case-insensitive), with a token created in Settings (see [Personal API Tokens](#personal-api-tokens)). Each authorized call updates the token's `lastUsedAt`. The session cookie does not authorize this route, and the token authorizes no route besides the collector ones and [`/mcp`](#mcp). A missing, malformed, unknown or revoked token returns an `UnauthorizedError` with status 401 and code `API_TOKEN_INVALID`.

Non-browser clients must send their own `User-Agent`: production sits behind Cloudflare, which answers a request with the default `urllib` one (`Python-urllib/3.x`) with a 403 `error code: 1010` before it reaches the Worker. Any custom value (`my-client/1.0`) passes, and the same applies to [`/mcp`](#mcp).

#### Rules

- `from` and `to` are inclusive and filter by measurement date; either can be omitted, and `filters` echoes them with `null` for an omitted one.
- A malformed or impossible date (such as `2026-02-31`) returns a 400 `ValidationError`; `from` after `to` returns an empty list.
- Returns every matching measurement of the token owner, ordered by date ascending, with no pagination.
- Empty optional values are `null`; the internal `id` is not included, since `date` identifies a measurement.
- `heightCm` is the user's height, or `null` while it isn't set, and then `derived.bmi` is `null`.

### GET /api/collector/water

Returns the token owner's water total per date ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)), for the same [token](#authentication) as the measurements route. The body is `count`, `filters` and `items`, each item `{ date, totalMl }`.

- `from` and `to` are inclusive and validated as in [the measurements route](#rules): a malformed or impossible date answers 400 `INVALID_DATE`, and `from` after `to` returns an empty list.
- Items are ordered by date ascending, with no pagination. A date with no log is absent; a date whose removals cancel out its drinks is present with `totalMl` 0.
- Totals are returned whether Water is on or off. Single logs and containers are not exposed.

## MCP

### /mcp

Model Context Protocol server over Streamable HTTP for AI chat clients, read-only (ADR 0048). It is stateless and outside `/api/*`, so `/mcp` is in `run_worker_first` and proxied by Vite in development.

#### Authentication

The same personal API token as the [collector](#collector), checked for every method before MCP handling, with the same 401 `UnauthorizedError` body and no `WWW-Authenticate` header. Every MCP message counts as one authorized call and updates the token's `lastUsedAt`.

#### Transport

`POST /mcp` carries the JSON-RPC messages; other methods get the SDK's `405`. A client that opens with a 2025-era handshake gets each reply as one SSE `data:` frame.

#### Tool `list_measurements`

Optional `from` and `to` (`YYYY-MM-DD`, inclusive). It returns the [collector response](#get-apicollectormeasurements) as `structuredContent` and the same JSON as a text block; the output schema is declared in `tools/list`. An invalid date returns a tool result with `isError: true` and the English text "Invalid date. Use a real calendar date in the format YYYY-MM-DD.", not a JSON-RPC error.

#### Tool `list_water_totals`

Optional `from` and `to` (`YYYY-MM-DD`, inclusive). It returns the [water collector response](#get-apicollectorwater) as `structuredContent` and the same JSON as a text block; the output schema is declared in `tools/list`. An invalid date returns a tool result with `isError: true`, as in `list_measurements`.

#### Tool `list_goals`

Optional `from` and `to` (`YYYY-MM-DD`, inclusive). It returns the [`GET /api/goals`](#get-apigoals) body, the goals in force over the range with their start references and validity periods, as `structuredContent` and the same JSON as a text block; the output schema is declared in `tools/list`. An invalid date or `from` after `to` returns a tool result with `isError: true` and the message and action text, for example "Invalid range. Use a start date on or before the end date.", not a JSON-RPC error.

#### Resource `weekilo://import-format`

`text/markdown`, the body of [`/import-format.md`](#get-import-formatmd).

#### Prompt `convert_spreadsheet`

No arguments. Returns two user messages: the agent prompt text (the one Settings copies, pointing at the embedded format instead of the URL) and the import format as an embedded resource.

Titles and descriptions are English, like the rest of the MCP text (ADR 0056); the tool error texts come from the API errors.

## Changing This

A new route, a changed request or response shape or a new error code updates, in the same change: the schema in `contracts/`, its registration in `tests/api/contracts.ts`, the endpoint table and any section of this page that describes the route, the `ErrorCode` enum and the Error Codes table, and the `en`, `pt-BR` and `es` catalogs in `domain/locales/` for a new `code`. A route that is public or outside `/api/*` also updates `run_worker_first` in `apps/api/wrangler.toml` ([configuration](configuration.md#wrangler-configuration)). The route's rules in [`apps/api/AGENTS.md`](../../apps/api/AGENTS.md) say how to add one.
