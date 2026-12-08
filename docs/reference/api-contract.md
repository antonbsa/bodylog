# API Contract

## Base Rules

All data routes require a session (see [Auth](#auth)), except `/api/collector/*` and `/mcp`, which require a personal API token instead (see [Collector](#collector) and [MCP](#mcp)), and the public pages `/api/health` and `/import-format.md` (see [Import Format](#import-format)). The API is served under `/api/*` on the same origin as the web app, so it sends no CORS headers; unknown `/api/*` routes return a JSON `NotFoundError` with status 404. The only routes outside `/api/*` are `/import-format.md` and `/mcp`.

## Status

### GET /api/health

Returns the public API liveness response. This endpoint confirms the Worker can
respond; it does not check database connectivity.

#### Response 200

```json
{
  "ok": true
}
```

---

## Import Format

### GET /import-format.md

Public (no session, no cookie) Markdown page written as instructions for an agent that converts a spreadsheet into a CSV the [importer](#csv-import) accepts. It is rendered from the importer's own alias table (`FIELD_ALIASES`) and limits (`MEASUREMENT_LIMITS`), plus a per-field type, unit and description, so it always matches the code. Prose is pt-BR; headers, field names, units and the example are English. The agent never asks during the conversion: it extracts only the schema's data, never invents a value, drops a whole row whose value is loose or doesn't fit (ranges, text in a number, ambiguous day/month order, every row of a repeated date), uses the current year for a date without one, and hands back the CSV with a list of what it ignored. A "Campos de marcação" section explains the `off_protocol` and `sick` flags: `1`, `true`, `sim` or `x` set one, and a CSV can't clear it. A "Dor por articulação" section explains the `joint_pain_*` columns: `1` to `5`, empty for no pain (never `0`), and an empty cell keeps the stored level.

The response is `200` with `content-type: text/markdown; charset=utf-8` and no explicit cache header. The path is outside `/api/*`, so `/import-format.md` is listed in `run_worker_first` in every `[env.*.assets]` config (production, preview and the local-only e2e) (otherwise the SPA fallback answers with `index.html`) and proxied by Vite in development.

---

## Auth

Every route outside `/api/auth/*`, `/api/health` and `/import-format.md` needs the `bodylog_session` cookie and answers a missing, unknown or expired session with:

```json
{
  "action": "Entre novamente para continuar.",
  "message": "Sessão inválida ou expirada.",
  "name": "UnauthorizedError",
  "statusCode": 401
}
```

All data is scoped to the session's user: each route reads and writes only that user's measurements. A session lasts 30 days, is renewed (and its cookie re-sent) on a request in its last 7 days, and ends at most 180 days after sign-in.

### GET /api/auth/github

Starts the GitHub sign-in. Sets a 10-minute `bodylog_github_oauth` cookie on `Path=/api/auth/github` holding the `state` and PKCE `code_verifier`, then answers 302 to `https://github.com/login/oauth/authorize` with `client_id`, `redirect_uri` (`<origin>/api/auth/github/callback`), `scope=read:user user:email`, `state` and an `S256` `code_challenge`.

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

Starts the Google sign-in like `GET /api/auth/github`: a 10-minute `bodylog_google_oauth` cookie on `Path=/api/auth/google`, then a 302 to `https://accounts.google.com/o/oauth2/v2/auth` with `client_id`, `redirect_uri` (`<origin>/api/auth/google/callback`), `response_type=code`, `scope=openid email profile`, `state` and an `S256` `code_challenge`.

### GET /api/auth/google/callback

Google's redirect target, with the same success page and failure redirects as the GitHub callback. The profile comes from the ID token: `sub` identifies the identity, the display name is `name` (else the email, else "Google"), and the email is kept only when `email_verified` is true. An ID token issued for another client, or a token response without one, lands on `/?error=failed`.

### Account linking

The first sign-in with an identity whose verified email matches an existing identity's email (case-insensitively) adds it to that identity's user, so GitHub and Google open the same account; a user already holding an identity from the same provider is skipped. An identity without a verified email always creates a new user. A returning identity keeps its user.

### POST /api/auth/dev-login

Signs in as the local seed user (identity `dev`/`dev`, display name "Dev"), creating it on first use, and answers like `GET /api/auth/session`. Exists only when the Worker has `DEV_LOGIN_ENABLED="true"`; everywhere else it answers the same 404 as an unknown route.

---

### POST /api/test/session

Test-only: exists only in the `e2e` Worker (`wrangler dev --env e2e`, used by `npm run test:e2e:api`), and every deployed environment answers the same 404 as an unknown route. Creates a new user (display name "E2E") owning the given measurements, starts its session, and answers like `GET /api/auth/session`. The body is a JSON object whose `measurements` is optional; each item takes a `date` (`YYYY-MM-DD`) plus the `PUT /api/measurements/by-date/:date` body, on distinct dates. A body that isn't a JSON object, or any invalid item, answers 400 with the same errors as that `PUT` and creates nothing (a later database failure can leave a partial seed, which only a fresh run's wiped D1 clears).

```json
{
  "measurements": [{ "date": "2026-06-09", "weightKg": 72.6 }]
}
```

---

### POST /api/auth/logout

Deletes the session row, so replaying the old cookie answers 401, and clears the cookie. Answers 200 with or without a session.

#### Response 200

```json
{
  "ok": true
}
```

---

### GET /api/auth/session

Returns the signed-in user with the profile the app needs at start.

#### Response 200

```json
{
  "user": {
    "id": "string",
    "displayName": "string",
    "email": "string | null",
    "heightCm": "number | null",
    "timeZone": "string | null",
    "reminderTime": "string | null",
    "measurementFields": ["string"]
  }
}
```

`heightCm` is null until the user sets it in Ajustes, and BMI is null meanwhile. `timeZone` is the IANA zone the device last reported, null until the first sync; the API reads a null zone as `America/Sao_Paulo` ([ADR 0046](../decisions/0046-per-user-height-and-device-time-zone.md)). `reminderTime` is the local `HH:MM` of the daily logging reminder, null until the user picks one ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md)). `measurementFields` lists the optional fields the account shows, in canonical order (`bodyFatPercentage`, `musclePercentage`, `restingMetabolismKcal`, `waistCm`, `sleepHours`, `disposition`, `energy`, `alcohol`, `jointPain`, `offProtocol`, `sick`, `notes`); until the user changes it in Ajustes it is the default set, which is every one of them except `energy`, `alcohol`, `jointPain`, `offProtocol` and `sick`, and the screens hide the rest. It only affects display: the other endpoints, the CSV export, the collector and MCP keep returning every field ([ADR 0052](../decisions/0052-hideable-optional-measurement-fields.md), [ADR 0053](../decisions/0053-body-state-measurement-fields.md)).

#### Response 401

The `UnauthorizedError` above.

## Profile

### PATCH /api/me

Updates the signed-in user's height, time zone, reminder time, enabled measurement fields, or any of them. The web app sends `timeZone` on start when the device's zone differs from the stored one.

#### Request

```json
{
  "heightCm": 172,
  "timeZone": "America/Sao_Paulo",
  "reminderTime": "07:00",
  "measurementFields": ["bodyFatPercentage", "waistCm"]
}
```

#### Rules

- At least one of the four fields; an absent field keeps its stored value.
- `heightCm` is a whole number from 50 to 250, or `null` to clear it.
- `timeZone` is an IANA zone name that Intl resolves, stored as sent so the app's next comparison with the device's spelling matches. UTC offsets such as `+03:00` are refused.
- `reminderTime` is a 24-hour `HH:MM` (`07:00`), or `null` to clear it. It belongs to the account and applies to every device that has the reminder on.
- `measurementFields` replaces the whole list. Every item must be one of the optional field keys above; `weightKg`, an unknown key, a non-string item, a non-array or `null` is refused. Duplicates collapse and the list is stored in canonical order. An empty list is valid and hides every optional field.
- An invalid body changes nothing.

#### Response 200

The `GET /api/auth/session` body with the updated user.

#### Response 400

```json
{
  "action": "Revise os dados do perfil e tente novamente.",
  "message": "Dados do perfil inválidos.",
  "name": "ValidationError",
  "statusCode": 400
}
```

## Goals

The user's weight goal with optional secondary targets, versioned by validity period (ADR 0054). These routes need the session cookie like every data route, and each sees only the caller's goals. Dates are `YYYY-MM-DD`, "today" and "yesterday" are in the user's time zone, and no other route (the collector, CSV, `/mcp` besides `list_goals`) carries goals.

A goal has this shape in every response; `toleranceKg` is set only for `maintain`, at most one of `deadline` and `weeklyRateKg` is set, and `endDate` is `null` while the goal is active. The `start*` fields are the start references the server took when the version was created.

```json
{
  "id": "0b5c5d0e-2f4e-4a51-9a34-7d1b0c2f9e11",
  "type": "lose",
  "targetWeightKg": 72,
  "toleranceKg": null,
  "deadline": "2026-12-31",
  "weeklyRateKg": null,
  "targetBodyFatPercentage": 15,
  "targetMusclePercentage": null,
  "targetWaistCm": null,
  "startWeightKg": 80.5,
  "startBodyFatPercentage": 22,
  "startMusclePercentage": null,
  "startWaistCm": null,
  "startDate": "2026-06-10",
  "endDate": null
}
```

### GET /api/goal

Returns the active goal and the start reference a goal starting on the requested date would get. The optional query parameter `startDate` (`YYYY-MM-DD`, default today) must be a valid date that is not after today, otherwise the request is rejected with 400.

#### Response 200

```json
{
  "goal": null,
  "startReference": {
    "weightKg": 80.75,
    "bodyFatPercentage": null,
    "musclePercentage": null,
    "waistCm": 88
  },
  "minStart": { "date": "2026-05-04", "reason": "first_weight" }
}
```

`goal` is the object above, or `null` when the user has no active goal. `startReference` holds, per metric, the 7-day average ending on `startDate`, else the latest recorded value up to it, else (secondary metrics only) the first value after it, else `null`; a goal can't be saved with a `null` weight, while a secondary target with a `null` start is stored as is and tracked by distance only; `minStart` is the earliest start a goal may have, with its `reason`: `first_weight` for the date of the first record (weight is required, so every record has it) or `previous_goal` for the day after the latest closed goal ended, whichever is later; it is `null` with no record and no ended goal; when `startDate` is the active goal's own start, a metric with no record left falls back to the start value the goal stored, as saving there does; the Ajustes form checks the target's side against it and prefills Manter's target weight with it.

### PUT /api/goal

Creates the active goal or changes it.

#### Request

```json
{
  "type": "lose",
  "targetWeightKg": 72,
  "deadline": "2026-12-31",
  "targetBodyFatPercentage": 15
}
```

`type` is `lose`, `gain` or `maintain`. `toleranceKg`, `deadline`, `weeklyRateKg`, `targetBodyFatPercentage`, `targetMusclePercentage`, `targetWaistCm` and `startDate` are optional, and absent or `null` means unset.

#### Rules

- `targetWeightKg` is required and within the weight limit; each secondary target is within its metric's limit ([Measurements](measurements.md#fields)).
- `maintain` requires `toleranceKg` greater than zero and allows neither `deadline` nor `weeklyRateKg`. `toleranceKg` sent with `lose` or `gain` is ignored.
- `deadline` is a date after today, except that the active goal's own deadline is accepted once past so the goal stays editable, and it must fall after the goal's start; `weeklyRateKg` is at least 0.01 (the two-decimal precision of the form); sending both is rejected. There is no other bound on either.
- `startDate` defaults to today; it is rejected when after today or before `minStart` (see `GET /api/goal`), with a message naming that date and its reason, except the active goal's own start, which stays accepted after its first records are deleted. The server takes the start references on that date: per metric, the average of the 7 calendar days ending on it, else the latest recorded value up to it. With no weight record up to it the goal is rejected.
- `lose` needs a target below the start weight and `gain` above it. A secondary target must differ from its start reference and needs at least one record of that metric.
- With no active goal, the goal starts on `startDate`. When `startDate` is not after the active goal's start, or the sent targets and pace are identical to the active goal's, the active goal is overwritten in place with the new start date and references. When the sent targets and pace are identical and `startDate` is absent or equal to the active goal's start, it is returned unchanged, unless it started today: then it is overwritten, so its references pick up the day's records. Otherwise its `endDate` becomes the day before `startDate` and a new goal starts on `startDate`, in one transaction.
- An invalid request changes nothing.

#### Response 200

```json
{ "goal": { "id": "0b5c5d0e-2f4e-4a51-9a34-7d1b0c2f9e11", "...": "..." } }
```

#### Response 400

A `ValidationError` whose `message` is the rule that failed, in Portuguese (for example "O prazo precisa ser uma data futura.", "Informe uma tolerância maior que zero." or "Registre uma medida antes de definir uma meta.") and whose `action` is "Revise os dados da meta e tente novamente.".

### DELETE /api/goal

Ends the active goal and keeps it in the history: its `endDate` becomes yesterday. A goal that started today is deleted instead, since it would end before it started.

#### Response 200

```json
{ "ok": true }
```

#### Response 404

A `NotFoundError` with `message` "Você não tem uma meta ativa.".

### GET /api/goals

Returns the goals whose validity overlaps the range, oldest start first. The MCP tool `list_goals` returns the same body.

#### Optional query params

```txt
from=YYYY-MM-DD
to=YYYY-MM-DD
```

#### Response 200

```json
{ "items": [{ "id": "0b5c5d0e-2f4e-4a51-9a34-7d1b0c2f9e11", "...": "..." }] }
```

#### Rules

- A goal overlaps when `startDate <= to` and (`endDate` is `null` or `endDate >= from`), so both bounds are inclusive and the active goal always matches an open or later `to`. An omitted bound is open; with neither, every goal is returned.
- A malformed or impossible date returns a 400 `ValidationError` with `message` "Data inválida.", and `from` after `to` one with `message` "Período inválido.", unlike the collector, which returns an empty list.

## Push

Routes behind the Web Push reminder ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md)). They need the session cookie and touch only the caller's rows.

### GET /api/push/vapid-public-key

Returns the key the browser passes to `pushManager.subscribe` as `applicationServerKey`.

#### Response 200

```json
{ "publicKey": "base64url string" }
```

### POST /api/push-subscriptions

Stores this device's subscription so the reminder reaches it. An endpoint is one device: posting it again refreshes its keys, and an endpoint stored under another account moves to the caller.

#### Request

The `PushSubscription.toJSON()` shape; extra fields such as `expirationTime` are ignored.

```json
{
  "endpoint": "https://push.example.com/send/abc",
  "keys": { "p256dh": "string", "auth": "string" }
}
```

#### Rules

- `endpoint` is an https URL, and `keys.p256dh` and `keys.auth` are non-empty strings.
- An invalid body stores nothing.

#### Response 200

```json
{ "ok": true }
```

#### Response 400

```json
{
  "action": "Ative o lembrete de novo e tente outra vez.",
  "message": "Inscrição de notificações inválida.",
  "name": "ValidationError",
  "statusCode": 400
}
```

### DELETE /api/push-subscriptions

Removes this device's subscription, which turns its reminder off. An endpoint the caller doesn't hold changes nothing and still answers 200, so signing out never fails on a stale row.

#### Request

```json
{ "endpoint": "https://push.example.com/send/abc" }
```

#### Response 200

```json
{ "ok": true }
```

#### Response 400

The same `ValidationError` as `POST` when `endpoint` is missing or isn't an https URL.

## Measurements

### GET /api/measurements

Lists measurements.

#### Optional query params

```txt
from=YYYY-MM-DD
to=YYYY-MM-DD
limit=number
offset=number
```

#### Response 200

```json
{
  "items": [
    {
      "id": "string",
      "date": "YYYY-MM-DD",
      "weightKg": 72.9,
      "bodyFatPercentage": 14.46,
      "musclePercentage": 43.72,
      "restingMetabolismKcal": 1700,
      "waistCm": 80.5,
      "sleepHours": 7.5,
      "disposition": 4,
      "energy": 3,
      "alcohol": 1,
      "offProtocol": true,
      "sick": null,
      "jointPain": { "kneeRight": 2 },
      "notes": "string or null",
      "derived": {
        "bmi": 25.83,
        "bodyFatKg": 10.54,
        "muscleKg": 31.87
      },
      "createdAt": "string",
      "updatedAt": "string"
    }
  ]
}
```

`derived.bmi` uses the user's height and is `null` while it is unset; the same holds for every `bmi` below.

---

### GET /api/measurements/by-date/:date

Finds a measurement by date.

#### Response 200

```json
{
  "item": {
    "id": "string",
    "date": "YYYY-MM-DD",
    "weightKg": 72.9,
    "bodyFatPercentage": null,
    "musclePercentage": null,
    "restingMetabolismKcal": null,
    "waistCm": null,
    "sleepHours": null,
    "disposition": null,
    "energy": null,
    "alcohol": null,
    "offProtocol": null,
    "sick": null,
    "jointPain": { "kneeRight": 2 },
    "notes": null,
    "createdAt": "string",
    "updatedAt": "string"
  },
  "heightCm": 168
}
```

`heightCm` is the user's height, or `null` while unset, so the registration screen can recompute the BMI live while editing.

#### Response 404

```json
{
  "item": null
}
```

---

### PUT /api/measurements/by-date/:date

Creates or updates the measurement for a date.

#### Request

```json
{
  "weightKg": 72.9,
  "bodyFatPercentage": 14.46,
  "musclePercentage": 43.72,
  "restingMetabolismKcal": 1700,
  "waistCm": 80.5,
  "sleepHours": 7.5,
  "disposition": 4,
  "energy": 3,
  "alcohol": 1,
  "offProtocol": true,
  "sick": null,
  "jointPain": { "kneeRight": 2 },
  "notes": "Slept well"
}
```

#### Rules

- `weightKg` is required.
- Other fields accept `number` or `null` (`notes` accepts a string or `null`); an omitted field is stored as `null`.
- `offProtocol` and `sick` accept `true`, `false`, `null` or an omitted value; `false`, `null` and omitted are all stored as `null`, so responses carry `true` or `null`. Any other type (a string, a number) is rejected with `INVALID_MEASUREMENT_INPUT`.
- Values outside the limits are rejected with the `INVALID_MEASUREMENT_INPUT` validation error (400): weight 20–300 kg, `bodyFatPercentage` and `musclePercentage` 1–80, `restingMetabolismKcal` 500–5000, `waistCm` 30–250, `sleepHours` 0–24, `disposition` an integer 1–5, `energy` an integer 1–5, `alcohol` an integer 0–3 (`0` none, `1` 1–2 doses, `2` 3–4, `3` 5 or more).
- `jointPain` is a map of joint key to an integer pain level 1–5 of the last 24 hours ([ADR 0058](../decisions/0058-joint-pain-per-joint.md)). The keys are `neck`, `shoulderLeft`, `shoulderRight`, `elbowLeft`, `elbowRight`, `wristLeft`, `wristRight`, `lowerBack`, `hipLeft`, `hipRight`, `kneeLeft`, `kneeRight`, `ankleLeft` and `ankleRight`. A `null` or omitted joint is not recorded, and omitting the map is the same as `{}`; an unknown key, a non-integer or a level outside 1–5 (0 included) is rejected with `INVALID_MEASUREMENT_INPUT`. Like every other field the PUT replaces: the stored joints become exactly the non-null entries sent, so a client sends back every joint it keeps. Responses carry a sparse map with only the recorded joints, `{}` when none.
- `notes` is trimmed; a blank string after trimming is stored as `null`.
- If the date already exists, update it.
- If the date does not exist, create it.

#### Response 200

```json
{
  "item": {
    "id": "string",
    "date": "YYYY-MM-DD",
    "weightKg": 72.9,
    "bodyFatPercentage": 14.46,
    "musclePercentage": 43.72,
    "restingMetabolismKcal": 1700,
    "waistCm": 80.5,
    "sleepHours": 7.5,
    "disposition": 4,
    "energy": 3,
    "alcohol": 1,
    "offProtocol": true,
    "sick": null,
    "jointPain": { "kneeRight": 2 },
    "notes": "Slept well",
    "createdAt": "string",
    "updatedAt": "string"
  }
}
```

---

### DELETE /api/measurements/:id

Deletes a measurement.

#### Response 200

```json
{
  "ok": true
}
```

## Dashboard

### GET /api/dashboard/weekly

Returns the weekly summaries of the current week and the previous week.

The response must include week date ranges and measurement counts so the UI can show the weekly registration count against the 7-day target.

Each week also returns its `recordedDates` (ascending `YYYY-MM-DD`) so the UI can draw the day dots; `measurementCount` is the recorded count. The weekly registration target is 7 (`0035-use-seven-day-weekly-target.md`) and the response carries no reliability label. Weekly averages include `waistCm`, `sleepHours`, `disposition`, `energy` and `alcohol`; the `offProtocol` and `sick` flags are never averaged, and a measurement flagged off-protocol still counts in every average (ADR 0053). `averages.jointPain` maps each joint with a level in the week to its average over the days that have one (two decimals); a joint without a level is absent, and the map is `{}` when no day holds joint pain (ADR 0058). The API returns raw averages and counts only; the UI computes variation (`0039-compute-weekly-variation-in-the-ui.md`).

#### Response 200

```json
{
  "current": {
    "weekStartDate": "YYYY-MM-DD",
    "weekEndDate": "YYYY-MM-DD",
    "measurementCount": 4,
    "recordedDates": ["YYYY-MM-DD"],
    "isCurrentWeek": true,
    "isPartialWeek": true,
    "averages": {
      "weightKg": 72.9,
      "bmi": 25.83,
      "bodyFatPercentage": 14.46,
      "bodyFatKg": 10.54,
      "musclePercentage": 43.72,
      "muscleKg": 31.87,
      "restingMetabolismKcal": 1700,
      "waistCm": 80.5,
      "sleepHours": 7.5,
      "disposition": 4,
      "energy": 3.5,
      "alcohol": 1,
      "jointPain": { "kneeRight": 2.5 }
    }
  },
  "previous": {
    "weekStartDate": "YYYY-MM-DD",
    "weekEndDate": "YYYY-MM-DD",
    "measurementCount": 7,
    "recordedDates": ["YYYY-MM-DD"],
    "averages": {
      "weightKg": 71.75,
      "bmi": 25.42,
      "bodyFatPercentage": 16.2,
      "bodyFatKg": 11.62,
      "musclePercentage": 42.75,
      "muscleKg": 30.67,
      "restingMetabolismKcal": 1680,
      "waistCm": 82,
      "sleepHours": 7,
      "disposition": 3,
      "energy": null,
      "alcohol": null,
      "jointPain": {}
    }
  }
}
```

`current` always represents the actual current week in the user's time zone (`America/Sao_Paulo` while none is stored), even when it has no records yet; the web UI reads `current` and `previous` only.

## History

### GET /api/history/weeks

Returns the weeks that have at least one record, newest first, for the Histórico screen. A page holds 8 weeks and a week is never split across pages, so each week summary matches the one Início shows.

#### Optional query params

```txt
before=YYYY-MM-DD
```

`before` excludes measurements on or after that date. To get the next older page, pass the `nextBefore` of the previous response. An invalid date returns the `INVALID_DATE` validation error (400).

#### Response 200

```json
{
  "weeks": [
    {
      "summary": {
        "weekStartDate": "YYYY-MM-DD",
        "weekEndDate": "YYYY-MM-DD",
        "measurementCount": 4,
        "recordedDates": ["YYYY-MM-DD"],
        "isCurrentWeek": true,
        "isPartialWeek": true,
        "averages": {
          "weightKg": 72.9,
          "bodyFatPercentage": 14.46,
          "musclePercentage": 43.72
        }
      },
      "measurements": [
        {
          "id": "string",
          "date": "YYYY-MM-DD",
          "weightKg": 72.9,
          "notes": "string or null",
          "derived": { "bmi": 25.83, "bodyFatKg": 10.54, "muscleKg": 31.87 }
        }
      ]
    }
  ],
  "nextBefore": "YYYY-MM-DD or null"
}
```

`summary` has the same shape as a weekly dashboard week (the example shows a few averages only) and `measurements` are the items of `GET /api/measurements`, newest first. `nextBefore` is the `weekStartDate` of the last returned week when older records exist, otherwise `null`. An empty history returns `{ "weeks": [], "nextBefore": null }`.

## Trends

### GET /api/trends

Returns every measurement as one point, oldest first, for the Tendências screen. It is not paged because the screen switches metric and period on the client, and `GET /api/measurements` caps `limit` at 100, which would break the "Tudo" period.

#### Response 200

```json
{
  "points": [
    {
      "date": "YYYY-MM-DD",
      "weightKg": 72.9,
      "bodyFatPercentage": 14.5,
      "musclePercentage": 43.7,
      "waistCm": null,
      "sleepHours": 7.5,
      "disposition": 4,
      "energy": 3,
      "alcohol": 1,
      "jointPain": { "kneeRight": 2 },
      "restingMetabolismKcal": 1650,
      "bmi": 25.83
    }
  ]
}
```

Every metric can be `null`; `jointPain` is the sparse map of the joints recorded that day (`{}` when none, ADR 0058); the points carry no flag; `bmi` is derived from the user's height and is `null` while it is unset. No records return `{ "points": [] }`.

## CSV Export

### GET /api/export/csv

Downloads all measurements as CSV.

#### Response 200

```csv
date,weight_kg,body_fat_percentage,muscle_percentage,resting_metabolism_kcal,waist_cm,sleep_hours,disposition,energy,alcohol,off_protocol,sick,joint_pain_neck,joint_pain_shoulder_left,joint_pain_shoulder_right,joint_pain_elbow_left,joint_pain_elbow_right,joint_pain_wrist_left,joint_pain_wrist_right,joint_pain_lower_back,joint_pain_hip_left,joint_pain_hip_right,joint_pain_knee_left,joint_pain_knee_right,joint_pain_ankle_left,joint_pain_ankle_right,notes,created_at,updated_at
2026-06-10,72.9,14.46,43.72,1700,80.5,7.5,4,3,0,1,1,,,,,,,,,,,,3,,,Slept well,2026-06-09T12:00:00.000Z,2026-06-09T12:00:00.000Z
```

#### Rules

- Includes all measurements ordered by date descending.
- Includes raw measurement fields and audit timestamps.
- Does not include internal database identifiers.
- Empty optional values are exported as empty cells; a set flag (`off_protocol`, `sick`) is exported as `1`.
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
- Values follow the limits in [measurements](measurements.md#csv-format) and `domain/measurement.ts`; `notes` are trimmed and blank notes are stored as `null`.

| Field                     | Accepted headers (normalized)                                            |
| ------------------------- | ------------------------------------------------------------------------ |
| `date`                    | `date`, `data`                                                           |
| `weight_kg`               | `weight_kg`, `peso_kg`, `peso`                                           |
| `body_fat_percentage`     | `body_fat_percentage`, `gordura_percentual`, `gordura`                   |
| `muscle_percentage`       | `muscle_percentage`, `musculo_percentual`, `musculo`                     |
| `resting_metabolism_kcal` | `resting_metabolism_kcal`, `metabolismo_basal_kcal`, `metabolismo basal` |
| `waist_cm`                | `waist_cm`, `cintura_cm`, `cintura`                                      |
| `sleep_hours`             | `sleep_hours`, `sono_horas`, `sono`                                      |
| `disposition`             | `disposition`, `disposicao`                                              |
| `energy`                  | `energy`, `energia`                                                      |
| `alcohol`                 | `alcohol`, `alcool`                                                      |
| `off_protocol`            | `off_protocol`, `fora_do_padrao`, `fora_do_protocolo`                    |
| `sick`                    | `sick`, `doente`                                                         |
| `joint_pain_<joint>`      | `joint_pain_knee_right` (14 joints), `Dor · Joelho direito`              |
| `notes`                   | `notes`, `notas`                                                         |
| `created_at`              | `created_at`                                                             |
| `updated_at`              | `updated_at`                                                             |

### Row Classification

- A fully blank row is ignored.
- A row with a date and no recognized value is counted as "no measurement" and skipped; it is not an error.
- A row with any recognized value (including notes only) is valid only with a valid weight and valid values everywhere else.
- A date that repeats in the file makes the later row invalid, naming the earlier row.
- Row errors are `{ row, column, value, message }`: `row` counts records in the file, 1-based with the header as row 1, `column` is the header as written in the file, `value` the offending cell and `message` Portuguese text.

### File-level Errors

Return 400 with a Portuguese `message` and `action` (the standard error envelope) and write nothing: empty or unreadable file, no `date` column, no weight column (the message names the missing column), two headers mapped to one field, and a missing `file` field.

### POST /api/import/csv/preview

Validates the file and reports what the import would do, without writing.

#### Response 200

```json
{
  "period": { "from": "2026-01-02", "to": "2026-06-10" },
  "counts": { "created": 10, "updated": 5, "noMeasurement": 2, "invalid": 1 },
  "updatedDates": ["2026-06-09"],
  "ignoredColumns": ["IMC"],
  "invalidRows": [
    {
      "row": 7,
      "column": "Sono",
      "value": "6-7",
      "message": "Valor inválido."
    }
  ]
}
```

- `period` spans the first and last valid date, and is `null` when no row is valid.
- `counts.invalid` counts rows, while `invalidRows` has one entry per invalid cell.
- `updatedDates` lists the valid dates that already have a record, ascending.

### POST /api/import/csv

Re-validates the file and writes every valid row in one D1 `batch()`, all or nothing. New dates are created; existing dates replace only the fields whose column is in the file. `created_at` is kept on update and `updated_at` is the import time, unless the file has those columns.

#### Request

The `file` field plus an optional `skipInvalid=true` form field.

#### Response 200

```json
{ "created": 10, "updated": 5, "skippedInvalid": 1 }
```

#### Response 400

Returned for a file-level error, or when the file has invalid rows and `skipInvalid` is not `true` (nothing is written).

## Personal API Tokens

Tokens an external client or agent uses instead of a browser session. These routes need the session cookie like every data route; a token in `Authorization: Bearer` doesn't authorize them, so a token never manages tokens. Each route sees only the caller's tokens, and another user's token id answers the same 404 as an unknown one.

A token is `bl_` followed by 32 random bytes in base64url (46 characters). The API stores only its SHA-256 and its last four characters, and returns the token itself only in the `POST` response.

### GET /api/tokens

Lists the caller's tokens, oldest first.

#### Response 200

```json
{
  "items": [
    {
      "id": "0b5c5d0e-2f4e-4a51-9a34-7d1b0c2f9e11",
      "name": "Agente",
      "lastFour": "x9Qk",
      "createdAt": "2026-11-21T12:00:00.000Z",
      "lastUsedAt": null
    }
  ]
}
```

### POST /api/tokens

Creates a token.

#### Request

```json
{ "name": "Agente" }
```

#### Rules

- `name` is required, trimmed, at most 50 characters, and unique among the caller's tokens.
- A user holds at most 3 tokens; creating another needs a revoke first.

#### Response 201

```json
{
  "item": {
    "id": "0b5c5d0e-2f4e-4a51-9a34-7d1b0c2f9e11",
    "name": "Agente",
    "lastFour": "x9Qk",
    "createdAt": "2026-11-21T12:00:00.000Z",
    "lastUsedAt": null
  },
  "token": "bl_3q2-7wJm0aK8Zr5yT1uVnB4cD6eF9gH0iJ2kL4mx9Qk"
}
```

#### Response 400

A `ValidationError` whose `message` is "Nome do token inválido." (missing, blank or too long), "Já existe um token com esse nome." or "Você já tem 3 tokens." (action "Revogue um token para criar outro.").

### DELETE /api/tokens/:id

Revokes a token by deleting it; the collector and `/mcp` reject it from the next request.

#### Response 200

```json
{
  "ok": true
}
```

#### Response 404

A `NotFoundError` with `message` "Token não encontrado.".

## Collector

### GET /api/collector/measurements

Returns the token owner's measurements as JSON for external clients and agents (ADR 0047).

#### Authentication

`Authorization: Bearer <personal API token>` (scheme case-insensitive), with a token created in Ajustes (see [Personal API Tokens](#personal-api-tokens)). Each authorized call updates the token's `lastUsedAt`. The session cookie does not authorize this route, and the token authorizes no route besides this one and [`/mcp`](#mcp). A missing, malformed, unknown or revoked token returns an `UnauthorizedError` with status 401 and `message` "Token de API inválido ou ausente.".

Non-browser clients must send their own `User-Agent`: production sits behind Cloudflare, which answers a request with the default `urllib` one (`Python-urllib/3.x`) with a 403 `error code: 1010` before it reaches the Worker. Any custom value (`my-client/1.0`) passes, and the same applies to [`/mcp`](#mcp).

#### Optional query params

```txt
from=YYYY-MM-DD
to=YYYY-MM-DD
```

#### Response 200

```json
{
  "filters": { "from": "2026-06-01", "to": null },
  "count": 1,
  "heightCm": 180,
  "items": [
    {
      "date": "2026-06-10",
      "weightKg": 72.9,
      "bodyFatPercentage": 14.46,
      "musclePercentage": 43.72,
      "restingMetabolismKcal": 1700,
      "waistCm": 80.5,
      "sleepHours": 7.5,
      "disposition": 4,
      "energy": 3,
      "alcohol": 1,
      "offProtocol": true,
      "sick": null,
      "jointPain": { "kneeRight": 2 },
      "notes": "string or null",
      "derived": {
        "bmi": 22.5,
        "bodyFatKg": 10.54,
        "muscleKg": 31.87
      },
      "createdAt": "2026-06-10T12:00:00.000Z",
      "updatedAt": "2026-06-10T12:00:00.000Z"
    }
  ]
}
```

#### Rules

- `from` and `to` are inclusive and filter by measurement date; either can be omitted, and `filters` echoes them with `null` for an omitted one.
- A malformed or impossible date (such as `2026-02-31`) returns a 400 `ValidationError`; `from` after `to` returns an empty list.
- Returns every matching measurement of the token owner, ordered by date ascending, with no pagination.
- Empty optional values are `null`; the internal `id` is not included, since `date` identifies a measurement.
- `heightCm` is the user's height, or `null` while it isn't set, and then `derived.bmi` is `null`.

## MCP

### /mcp

Model Context Protocol server over Streamable HTTP for AI chat clients, read-only (ADR 0048). It is stateless and outside `/api/*`, so `/mcp` is in `run_worker_first` and proxied by Vite in development.

#### Authentication

The same personal API token as the [collector](#collector), checked for every method before MCP handling, with the same 401 `UnauthorizedError` body and no `WWW-Authenticate` header. Every MCP message counts as one authorized call and updates the token's `lastUsedAt`.

#### Transport

`POST /mcp` carries the JSON-RPC messages; other methods get the SDK's `405`. A client that opens with a 2025-era handshake gets each reply as one SSE `data:` frame.

#### Tool `list_measurements`

Optional `from` and `to` (`YYYY-MM-DD`, inclusive). It returns the [collector response](#get-apicollectormeasurements) as `structuredContent` and the same JSON as a text block; the output schema is declared in `tools/list`. An invalid date returns a tool result with `isError: true` and the text "Data inválida. Use uma data real do calendário no formato YYYY-MM-DD.", not a JSON-RPC error.

#### Tool `list_goals`

Optional `from` and `to` (`YYYY-MM-DD`, inclusive). It returns the [`GET /api/goals`](#get-apigoals) body, the goals in force over the range with their start references and validity periods, as `structuredContent` and the same JSON as a text block; the output schema is declared in `tools/list`. An invalid date or `from` after `to` returns a tool result with `isError: true` and the message and action text, for example "Período inválido. Use uma data inicial anterior ou igual à data final.", not a JSON-RPC error.

#### Resource `bodylog://import-format`

`text/markdown`, the body of [`/import-format.md`](#get-import-formatmd).

#### Prompt `convert_spreadsheet`

No arguments. Returns two user messages: the agent prompt text (the one Ajustes copies, pointing at the embedded format instead of the URL) and the import format as an embedded resource.

Titles and descriptions shown to the user are pt-BR; names, the URI and JSON keys are English.
