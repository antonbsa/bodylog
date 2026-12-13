# Product

BodyLog is a personal, mobile-first PWA for logging daily bioimpedance scale readings and reading weekly progress at a glance. It replaces a Google Sheets spreadsheet for one user, the project owner. How the screens look is in [UI direction](product/ui-direction.md); ideas outside the current scope are in [future ideas](product/future-ideas.md).

## The Problem

Daily body metrics were recorded in a Google Sheets spreadsheet. The workflow works, but it is not ideal for frequent mobile use: the spreadsheet is good for storage and formulas, but it creates friction for daily logging and makes weekly progress harder to read quickly on a smartphone.

The owner records bioimpedance scale measurements under similar daily conditions. The spreadsheet tracked weight, BMI, body fat percentage, muscle percentage and resting metabolism, and calculated body fat mass in kg, muscle mass in kg, weekly averages and weekly variation compared with the previous week.

## Who It's For

The initial and only target user is the project owner. The app does not support multiple users.

## Goal

Build a personal, mobile-first interface for daily body metrics logging and weekly progress tracking that reduces logging friction and makes weekly evolution easier to understand than the spreadsheet. The app lets the user:

- register daily body measurements;
- edit and delete measurements;
- view measurement history;
- view weekly averages;
- compare the current partial week against the previous full week;
- import existing historical data from CSV;
- export records to CSV for backup;
- sign in with a GitHub or Google account and keep a private history of their own;
- optionally log the water they drink through the day against a daily target, with a reminder when they fall behind.

### Constraints

- The app is mobile-first.
- It stays simple enough to complete and maintain as a personal project, favoring delivery over completeness.
- It is useful as a portfolio project.
- TypeScript across frontend and backend, deployed fully on Cloudflare.

### Success Criteria

The app succeeds when:

- the user can log a daily measurement faster than using the spreadsheet;
- the user can review weekly progress without manually calculating averages;
- historical spreadsheet data can be imported from CSV;
- the user can export data as CSV backup;
- the app is usable from a smartphone;
- the app is deployed on Cloudflare, and each account sees only its own data.

## Core Flows

The authenticated app has four screens behind a bottom tab bar (Home, History, Trends, Settings) and a full-screen Entry route (`0033-use-bottom-navigation.md`).

### Log In

1. The user opens the app.
2. If not signed in, the login screen is displayed, with a link to the privacy policy (`/privacy`), which opens signed in or not.
3. The user taps "Entrar com GitHub" or "Entrar com Google" and authorizes BodyLog on the provider.
4. The first sign-in creates the account, unless the provider's verified email already belongs to an account, which it opens; later ones return to it.
5. The user lands on Home.
6. If the user cancels on the provider or the sign-in fails, the login screen shows a message for that case.

### Read the Week on Home

1. The authenticated user opens the app on Home.
2. The "Últimos 7 dias" card shows the 7-day weight average and, with an active goal, the remaining distance, the status and a progress track from the start to the target; without a goal it offers "Definir meta", and an account with no record offers "Registrar hoje".
3. The "Esta semana" block shows the current week averages and their variation against the previous full week, in a neutral tone, or green and amber against an active goal (`0031-use-neutral-variation-color.md`, ADR 0054).
4. Its header shows the recorded days as seven day dots and the count against the 7-day target, plus the comparison week and its count (`0035-use-seven-day-weekly-target.md`).

### Create a Daily Measurement

1. The user taps the central add button.
2. The Entry screen opens with today's date selected.
3. The system checks whether a record already exists for the selected date.
4. If no record exists, the form is empty.
5. The user enters at least weight.
6. The user optionally enters body fat percentage, muscle percentage, resting metabolism, waist, sleep, disposition, and notes (`0032-add-waist-sleep-disposition-and-notes-fields.md`), plus energy, alcohol and the off-protocol and sick flags when the account turned them on (`0053-body-state-measurement-fields.md`), and, when the account turned it on, a 1–5 pain level of the last 24 hours for each joint they pick that day (`0058-joint-pain-per-joint.md`).
7. The user saves.
8. The system creates the measurement, returns to Home and confirms with a toast.
9. Home and History reflect the new record.

### Edit a Measurement by Date

1. The user opens the Entry screen from a History row, from "Editar" on Home, or by changing the date on the Entry screen.
2. The system checks whether a record exists for that date.
3. If a record exists, the form is populated with existing values.
4. The user changes values.
5. The user saves.
6. The system updates the existing measurement for that date.
7. Weekly averages and history update accordingly.

### Delete a Measurement

1. The user opens a measurement in edit mode.
2. The user chooses "Excluir medida".
3. The system asks for confirmation in a dialog.
4. The user confirms.
5. The system deletes the measurement and returns to Home.
6. History and weekly calculations update accordingly.

### Browse the History

1. The user opens History.
2. The system displays measurements as weekly cards, newest week first, loading older weeks on demand.
3. The user reviews the recorded values of each day.
4. The user taps a row to open it in edit mode.

### Export CSV

1. The user chooses the export action in Settings.
2. The system generates a CSV file with all records.
3. The user downloads the file, which serves as a manual backup.

### Import CSV

1. Optionally, the user copies the agent instructions in Settings and gives them to an agent with the spreadsheet; the agent returns a CSV that follows the public format page, plus a list of what it left out.
2. The user chooses the import action in Settings.
3. The user selects a CSV exported from the previous spreadsheet workflow.
4. The system validates the file.
5. Valid rows are imported or updated by date.
6. Invalid rows are reported.
7. The system shows an import summary.
8. Home and History reflect imported records.

### Manage Personal API Tokens

1. The user opens the "Agentes de IA" group in Settings, which lists each token's name, last four characters, creation date and last use.
2. The user creates a token by giving it a name, unique among their tokens and at most 50 characters; a name already in use is flagged while typing and blocks creation.
3. The system shows the token once, copies it to the clipboard, and warns that it won't be shown again; a copy button stays in case the automatic copy fails.
4. A user who already has three tokens sees a message to revoke one before creating another.
5. The user revokes a token after a confirmation, and the system deletes it.

### Set a Weight Goal

1. The user opens the "Meta" section in Settings and taps "Definir meta", which opens the goal page.
2. The user picks Perder, Ganhar or Manter and a target weight; Manter also takes a tolerance and starts with the current weight as its target, and Perder and Ganhar can take no pace, a deadline (picked in the same calendar as Entry, future days only, though an expired deadline can be kept when editing) or a weekly rate.
3. The user can fill optional secondary targets for body fat, muscle and waist; an empty one is no target.
4. On saving, the system takes the 7-day average of each targeted metric as the start reference; with no measurement yet it asks the user to log one first, while a secondary target never needs a record of its metric.
5. The goal starts today unless the user picks an earlier "Início da meta" (from the first weight record and after the previous goal ended); editing a goal keeps its start by default and opens a new version only when its targets change and it starts later, and "Encerrar meta" ends the goal after a confirmation, keeping its history (`0054-weight-goal-with-optional-secondary-targets.md`).

### Receive the Daily Reminder

1. The user turns on "Lembrar de registrar" in Settings on a device; the system asks for notification permission and, the first time, sets the reminder time to 07:00.
2. The user can change the time at any moment; it applies to every device of the account that has the reminder on.
3. At that time on the device's clock, a device whose account has no measurement for that day gets a notification and a badge on the app icon; tapping it opens Entry on today.
4. Once Home shows that day's measurement, from this or another device, the badge and any reminder still in the notification list clear.
5. Turning the switch off, or signing out, stops the reminder on that device only and keeps the chosen time.

### Track Water Today

1. The user turns on "Water" in Settings; the account starts with a suggested daily target, a 21:00 stop-drinking time and one 500 ml container, which the user adjusts before adding the containers they drink from.
2. Home shows a water card with today's total, the target and whether the user is on pace or behind, and by how much in ml and in default containers.
3. Each time the user drinks, they tap the container they used, or "Other amount" for any ml; "Undo" removes today's latest log.
4. With the water reminder on for a device, a notification at each water check reports the shortfall when the user is behind; tapping it opens Home (`0062-water-intake-with-pace-reminders.md`).

## Functional Requirements

### FR-001 — Log a Daily Measurement

The system must allow the user to create a body measurement for a selected date.

#### Acceptance Criteria

- The date defaults to today.
- The user can select a different date.
- `weightKg` is required.
- `bodyFatPercentage` is optional.
- `musclePercentage` is optional.
- `restingMetabolismKcal` is optional.
- `waistCm`, `sleepHours`, `disposition` (1–5) and `notes` are optional (ADR 0032).
- `energy` (1–5), `alcohol` (0–3: none, little, moderate, a lot), `offProtocol` and `sick` (flags) are optional and off by default: they are not in the default set of shown fields, so every account sees them only after turning them on in Settings (ADR 0053).
- `offProtocol` marks a weigh-in taken outside the usual conditions (another time, after eating, drinking or training, or another scale) and `sick` marks a day with illness or symptoms; a flagged measurement still enters every average, trend and comparison (ADR 0053).
- Each account can hide any optional field in Settings; weight is always shown. A record that holds a value in a hidden field shows it filled and editable, and saving keeps it. Hiding only changes what the screens show: the API, CSV and the agent endpoints keep every field (ADR 0052).
- "Dor articular" is an optional field like the others, off by default. In Entry the user picks any number of joints from a fixed catalog, each picked joint gets a 1–5 scale, and a picked joint left without a level is not recorded; a loaded record shows its recorded joints already picked (ADR 0058).
- The system stores at most one measurement per date.
- If the selected date has no record, the form is empty and creates a new measurement.
- If the selected date already has a record, the form loads the existing data for editing.

---

### FR-002 — Edit a Measurement

The system must allow the user to update an existing measurement.

#### Acceptance Criteria

- Existing measurements can be opened for editing.
- Updating a measurement preserves the same date.
- Updated values are reflected in the history list.
- Updated values are reflected in weekly averages and variations.

---

### FR-003 — Delete a Measurement

The system must allow the user to delete an existing measurement.

#### Acceptance Criteria

- A measurement can be deleted from its edit screen (ADR 0033).
- The user must confirm deletion before it happens.
- Deleted records no longer appear in history.
- Weekly averages and variations are recalculated after deletion.

---

### FR-004 — List Measurements

The system must display recorded measurements.

#### Acceptance Criteria

- History groups recorded days into week cards, newest week first, and within a card lists days newest first.
- Each week card shows its period, its count of recorded days and a "Média" row with the week's average weight, body fat and muscle.
- Each day row shows the date with weekday, weight, body fat percentage and muscle percentage, with an em dash for a missing value. A field the account hid in Settings has no column in either view (ADR 0052).
- A "Simples / Detalhado" switch next to the title toggles the view for every card with one tap anywhere on it. Simples is the default and shows the fields above; Detalhado is a compact table with one line per day and a column for weight plus each field the account shows (up to body fat, muscle, waist, resting metabolism, sleep and disposition; energy and alcohol are not columns), the same columns in the "Média" row, an em dash for a missing value, and no horizontal scroll from 320 px.
- The chosen view is kept on the device, and a storage failure falls back to Simples without an error.
- A day row shows a note icon when the record has notes, unless the account hid Notas.
- A day row also shows a flag icon when the record is marked off-protocol and a thermometer icon when it is marked sick, next to the note marker in both views, unless the account hid that flag (ADR 0053).
- Derived values (BMI, body fat mass, muscle mass) are not listed in History; BMI appears only in the Entry screen in edit mode, and body fat and muscle mass appear there and in Trends (as kg).
- The list is usable on mobile.

---

### FR-005 — Calculate Derived Values

The system must calculate derived body metrics from the stored values.

#### Acceptance Criteria

- BMI is calculated from weight and the height the user sets in Settings; while no height is set, BMI shows "—" and Settings says the height is missing.
- Body fat mass is calculated when weight and body fat percentage are available.
- Muscle mass is calculated when weight and muscle percentage are available.
- Trends lists weight and the metrics the account shows, which includes energy and alcohol once enabled and never the two flags (ADR 0053), and one "Dor articular" metric once joint pain is enabled and a joint has a level, with a second select to pick the joint (ADR 0058); a selected metric that gets hidden falls back to weight (ADR 0052).
- Trends shows body fat and muscle in % or kg, the kg per record calculated from weight and the percentage.
- Derived values are not required to be stored in the database.

#### Formulas

```txt
BMI = weightKg / (heightM * heightM)
bodyFatKg = weightKg * bodyFatPercentage / 100
muscleKg = weightKg * musclePercentage / 100
```

---

### FR-006 — Weekly Averages

The system must group measurements by week and calculate weekly averages.

#### Acceptance Criteria

- Weeks start on Monday.
- Weeks end on Sunday.
- Only days with measurements are included in averages.
- Missing days are not counted as zero.
- The system shows how many measurements were used in the current week.
- The UI shows the current week registration count against a 7-day target, with the recorded days (ADR 0035).
- The API returns weekly averages for all twelve recorded metrics: the ten above plus energy and alcohol, and one average per joint with a pain level in the week (ADR 0058). The two flags are never averaged, and a measurement flagged off-protocol still counts in every average (ADR 0053).
- Home shows up to eight of them: weight, body fat, muscle, waist, sleep, disposition, energy and alcohol, leaving out the ones the account hid in Settings (ADR 0052) and the two body-state scales until the account turns them on (ADR 0053); when the account turned on joint pain, one more row per joint with a level in either week it compares (ADR 0058); metabolism and derived values are not shown in the weekly block.

---

### FR-007 — Weekly Comparison

The system must compare the current week against the previous week.

#### Acceptance Criteria

- The current week is compared even when incomplete.
- The comparison uses the partial current week against the previous full week.
- The UI clearly indicates when the current week is partial.
- Absolute variation is displayed.
- Percentage-based metrics display absolute changes in percentage points.
- The system indicates whether each metric moved up, down, or stayed stable.
- A metric is stable when its change rounds to zero at the displayed precision (ADR 0039).
- The UI shows variations in a neutral tone by default, and green or amber only for metrics an active goal targets (ADR 0031, ADR 0054), without health advice, diagnosis, recommendations, or motivational interpretation.

---

### FR-008 — Weekly Dashboard

The system must provide a dashboard as the main screen.

#### Acceptance Criteria

- The dashboard is the initial authenticated screen.
- The dashboard shows current week averages for weight and for each of body fat, muscle, waist, sleep, disposition, energy and alcohol that the account shows (ADR 0052, ADR 0053).
- If the current week has no records yet, the dashboard summary cards show empty values (`-`) instead of another week's metrics.
- The dashboard shows comparison against the previous week.
- The dashboard opens with the "Últimos 7 dias" card: the weight average over today and the six days before it (a dash when none is recorded). With an active goal it adds the remaining distance, the status (Adiantado, No ritmo, Atrasado, Na faixa, Fora da faixa, Prazo encerrado, Meta atingida, or the distance alone) with an icon, in green, amber or neutral, and a track from the start to the target marking the average and today's expected value (Manter: the tolerance band; a Manter secondary is a floor for muscle or a ceiling for body fat and waist), plus a compact row per secondary target (gordura, músculo, cintura) with its own 7-day average, target, small track and status icon; without a goal it shows a discreet "Definir meta" link to the goal page (ADR 0054).
- An account with no record at all sees a message and a "Registrar hoje" button in that card; otherwise the measurement form opens from the central add button.
- The dashboard is mobile-first.
- The authenticated app uses separate screens (Home, History, Trends, Settings) with a bottom tab bar (ADR 0033).
- The measurement form is a full-screen route opened from the central add button or from a history row.
- Charts are limited to the Trends screen (ADR 0030).
- Goal-relative color, where variations of metrics that have a target are colored by direction toward or away from it while a weight goal is active, applies to the Home weekly chips (ADR 0054, FR-017); Trends chips stay neutral.

---

### FR-009 — CSV Export

The system must allow the user to export measurements as CSV.

#### Acceptance Criteria

- The user can download a CSV file with all measurements, including the optional fields (ADR 0032, ADR 0053).
- The CSV includes raw stored fields.
- The CSV format is documented.
- Export works without Google Sheets integration.

---

### FR-010 — CSV Import

The system must allow the user to import historical measurements from a CSV file.

#### Acceptance Criteria

- The user can upload a CSV file whose columns are identified by header name (canonical, pt-BR or spreadsheet names; unknown columns are ignored and listed), with `,` or `;` delimiters and UTF-8 or Windows-1252 encoding.
- Settings describes the supported format before a file is chosen.
- The public page `/import-format.md` describes the format as instructions for an agent, and a "Copiar instruções para agente" row in Settings copies a prompt that points to it with the current origin's URL, confirming with a toast.
- Only date and weight are required; dates are `YYYY-MM-DD` or `DD/MM/YYYY`, and numbers accept a dot or comma decimal.
- The system validates the file and each row, and shows a preview before writing: period, counts of new, updated, no-measurement and invalid rows, the dates that will be updated, the ignored columns and every invalid row with its reason.
- Nothing is written until the user confirms; cancelling leaves the data unchanged.
- With invalid rows, the user chooses between importing only the valid rows and cancelling.
- The system upserts records by date, replacing only the fields whose cell has a value (empty cells and absent columns keep the stored value, ADR 0049), and writes all valid rows or none.
- The system reports how many measurements were imported (new and updated) and how many invalid rows were skipped.

---

### FR-011 — Accounts and Sign-in

The system must give each person their own account, signed in with GitHub or Google (`0044-multi-user-accounts-with-oauth-sign-in.md`).

#### Acceptance Criteria

- The first sign-in creates an account (open sign-up); a later sign-in returns to the same account.
- Signing in with the other provider using the same verified email opens the same account; an unverified email always creates a separate one.
- Each account sees and edits only its own measurements, on every screen, in the CSV export and through the import; two accounts can record the same date.
- Sessions are stored on the server: they last 30 days, renew while in use and end at most 180 days after sign-in.
- All data routes require a session, except the collector endpoint and `/mcp`, which require a personal API token (FR-014, FR-015).
- Logout ends the session on the server, so a copied cookie stops working.
- Cancelling on the provider or a failed sign-in returns to the login screen with a message.

---

### FR-012 — PWA Installability

The system must be installable as a basic PWA.

#### Acceptance Criteria

- The app has a manifest.
- The app has basic icons.
- The app can be installed on a smartphone.
- Offline-first support is not required.

---

### FR-013 — UI Language and Presentation

The system must present the interface using the documented UI direction.

#### Acceptance Criteria

- Visible labels and interface copy are English with `pt-BR` and `es` translations, in the language chosen per account (ADR 0056).
- The UI supports light and dark themes, following the system with a manual override (ADR 0034).
- Settings lets the user start the date picker calendar on Monday (default) or Sunday; the choice is kept on the device and does not change how weeks are calculated.
- Numbers and dates use `Intl` formatting for the UI language (`72.4` and `MM/DD/YYYY` in English, `72,4` and `DD/MM/YYYY` in pt-BR and es), and weight and lengths display in the account's units, kg or lb and cm or in (ADR 0056, ADR 0057).
- Empty summary values display `-`.
- The history screen displays a "Nenhuma medida ainda." message with a "Registrar hoje" action when no records exist.
- The UI includes loading, empty, error, disabled, and submitting states where applicable.
- The UI avoids strong gradients, heavy glassmorphism, gamified fitness visuals, floating AI assistant patterns, and generic motivational copy.

---

### FR-014 — Read-only Collector Endpoint

The system must let external clients and agents read a user's measurements as JSON with that user's personal API token (`0047-read-only-collector-endpoint-authorized-by-personal-tokens.md`).

#### Acceptance Criteria

- `GET /api/collector/measurements` returns the token owner's measurements with derived values, ordered by date ascending, optionally limited by an inclusive `from`/`to` date range.
- Only a personal API token in `Authorization: Bearer` authorizes it; the session cookie does not, a revoked token stops working, and a token authorizes no route besides the collector and `/mcp` (FR-015).
- Each authorized call updates the token's last use shown in Settings.
- `GET /api/collector/water` returns the token owner's daily water totals with the same range and token rules (FR-018).

### FR-015 — Read-only MCP Server

The system must let AI chat clients read a user's measurements and convert a spreadsheet through an MCP server authorized by the user's personal API token (`0048-read-only-mcp-server-authorized-by-personal-tokens.md`).

#### Acceptance Criteria

- `/mcp` answers MCP requests with the tool `list_measurements`, which returns the same data as the collector endpoint (optional inclusive `from`/`to`), the tool `list_goals`, which returns the weight goals in force over an optional date range (FR-017), and the tool `list_water_totals`, which returns the same data as `GET /api/collector/water` (FR-018); an invalid date is a tool error with an English message.
- The resource `bodylog://import-format` serves the import format Markdown, and the prompt `convert_spreadsheet` gives the agent the conversion instructions with that format embedded.
- Only a personal API token in `Authorization: Bearer` authorizes it, with the same 401 as the collector; nothing it offers writes data.
- The "Agentes de IA" group in Settings shows the `/mcp` URL of the current origin with a copy button above the API tokens, and a "Como conectar" row opens the steps for a Claude.ai custom connector and the Claude Code command with its own copy button.

### FR-016 — Daily Logging Reminder

The system must remind the user to log the day's measurement with a Web Push notification at a time they choose (`0050-daily-logging-reminder-via-web-push.md`).

#### Acceptance Criteria

- Settings has a switch that turns the reminder on for the current device only; another device of the same account shows it off until it is turned on there.
- Turning it on asks for notification permission, subscribes the device and, the first time, saves 07:00 as the account's reminder time. Turning it off stops the daily reminder on that device and keeps the time, and the device's subscription is removed once no reminder is on there (FR-019); turning it on again doesn't ask for permission again while it is granted.
- While the switch is on, Settings shows the time, which opens a dialog to change it, and the device's time zone, read-only.
- The notification is sent at the reminder time in the user's time zone (`America/Sao_Paulo` until the device reports one), and only when that local date has no measurement. Tapping it opens Entry.
- Where the platform supports app badges, the notification also badges the app icon, and Home clears the badge and closes the reminder still in the notification list once it loads that day's measurement.
- A subscription the push service reports as gone is deleted, signing out removes the current device's subscription, and a failed send is logged without a retry.
- With permission denied the switch stays off with a line about allowing notifications; where push is unavailable (for example iOS outside an installed app) the switch is disabled with "Instale o app na tela de início para receber lembretes".
- Besides it, only the water reminder exists (FR-019): there is no weekly summary, no weekday choice, no snooze and no notification actions, and preview sends nothing.

### FR-017 — Weight Goal

The system must let the user define one weight goal with optional secondary targets, versioned by validity period (`0054-weight-goal-with-optional-secondary-targets.md`).

#### Acceptance Criteria

- Settings has a "Meta" section: without a goal it offers "Definir meta"; with one it shows the type, target, tolerance or pace and secondary targets, with "Editar" and "Encerrar meta" after a confirmation. "Definir meta" and "Editar" open the goal page (`/meta`).
- The goal type is Perder, Ganhar or Manter, with a required target weight. Manter takes a tolerance greater than zero and has no deadline or rate; Perder and Ganhar take no pace, a deadline or a weekly rate, never both.
- Secondary targets for body fat, muscle and waist are optional fields, each showing the current value; each inherits the deadline and takes its direction from the start reference vs the target.
- The goal has an "Início da meta" date, today by default, never in the future, never before the first weight record and never before the previous goal ended; the start reference is the 7-day calendar average ending on it, falling back to the latest record; with no measurement a goal can't be created, and the message says so; a secondary metric with no record up to the start takes its first record after it, and a secondary target never recorded is accepted and shows only the remaining distance.
- Invalid goals are rejected with stable error codes, which the web translates, by the same validation in the form and in the API; the form also checks the target's side against the start reference, and shows each error under its field in place of the hint; an API error shows as a toast and keeps the page open.
- Choosing Manter fills the target weight with the current weight (the start reference), and a Manter band that leaves out the current weight shows a hint suggesting Perder or Ganhar.
- Saving a change with a later start closes the active goal the day before it and opens a new one from there; a start that is not after the active goal's, or a change of the start alone, overwrites it. Editing keeps the active goal's start by default. "Encerrar meta" ends the goal and keeps its history.
- A user has at most one active goal and never reads or changes another user's goals.
- `GET /api/goals?from&to` and the MCP tool `list_goals` return the goals in force over the range. The collector endpoint and CSV carry no goals.
- The Home goal overview and goal-relative colors are in place (ADR 0054, FR-008); the Trends target line arrives with the follow-up work, so Trends is unchanged until then.

### FR-018 — Water Intake

The system must let the user log the water they drink through the day against a daily target, on accounts that turn Water on (`0062-water-intake-with-pace-reminders.md`).

#### Acceptance Criteria

- Settings has a "Water" section with a switch, off for every account. Turning it on the first time sets the water target to the suggestion below (2,500 ml with no weight recorded), the stop-drinking time to 21:00 and one default container, "Bottle", of 500 ml. Turning it off hides water everywhere but Settings and keeps every value and log; turning it on again restores them.
- While Water is on, the section edits the water target, with a "Suggest" action that fills 35 ml/kg × the latest weight rounded to 100 ml, captioned as a common rule of thumb and disabled with no weight recorded; the stop-drinking time, with the hint "1–2 h before bed" and the window start shown read-only as the reminder time (07:00 while unset); and the containers: add, rename, change capacity, make default and delete.
- The water target is 500–10,000 ml; a capacity and an "Other amount" are whole ml from 10 to 3,000; a container name is 1–30 characters and unique among the user's containers; a user has 1 to 6 containers, exactly one default, and the default can't be deleted; the stop-drinking time is after the window start. The same validation runs in the form and in the API, with stable error codes.
- While Water is on, Home shows a water card with today's total and target, the water pace and one button per container with its name and capacity, plus "Other amount" and "Undo". Water is always in ml, whatever the account's units.
- The water pace is "Target reached" once the total reaches the target, "On pace" while the total reaches expected water, and otherwise "Behind" by the missing ml and the same amount in default containers to one decimal (for example "Behind 400 ml · ≈ 0.4 Bottle"). Expected water is 0 until the window start, rises linearly to the target at the stop-drinking time and stays there afterwards, computed from the current settings.
- A tap logs its amount at once and updates the card before the API answers; a failed save reverts the card and shows an error toast, and retrying the same log never counts it twice. "Undo" deletes today's latest log and shows a toast saying what it removed; it is disabled with no log today.
- A log belongs to the local date at the moment it is made, in the user's time zone. There is no way to log for another time or date, or to edit a log; editing or deleting a container leaves past logs unchanged.
- Entry, the weekly averages and comparison, History, Trends and CSV carry no water.
- `GET /api/collector/water` and the MCP tool `list_water_totals` return `{ date, totalMl }` for each date with at least one log, oldest first, over an optional inclusive `from`/`to` range, whether Water is on or off.
- A user never reads or changes another user's water logs, containers or water settings.

### FR-019 — Water Reminder

The system must notify the user at each water check when they are behind their water pace, on the devices that turn the water reminder on (`0062-water-intake-with-pace-reminders.md`).

#### Acceptance Criteria

- While Water is on, the "Water" section in Settings has a "Water reminder" switch for the current device only, independent of the daily logging reminder; permission, denied and unavailable states behave as in FR-016.
- The water checks of a day fall each time expected water reaches another multiple of the default container's capacity before the stop-drinking time, plus the stop-drinking time itself, at minute precision in the user's time zone and from that day's settings; for example 07:00–21:00, 3,000 ml and a 1,100 ml default give 12:08, 17:16 and 21:00.
- At a check, a device with the water reminder on gets a notification only when today's total is below expected water. Its text, in the account's language, states the shortfall in ml and in default containers, and tapping it opens Home.
- A water reminder replaces the previous water reminder in the notification list and never the daily logging reminder, and it sets no app badge.
- Nothing is sent with Water off, once the target is reached, or in preview; a failed send is logged without a retry, and a subscription the push service reports as gone is deleted.
- Turning the switch off stops water reminders on that device only; the notification has no action buttons and no snooze.

## Non-Functional Requirements

### NFR-001 — Mobile-first

The interface must prioritize smartphone usage.

### NFR-002 — Simplicity

The implementation should favor a clear, maintainable solution over advanced abstractions.

### NFR-003 — TypeScript

Frontend and backend must use TypeScript.

### NFR-004 — Cloudflare Deployment

The app must be deployed fully on Cloudflare.

### NFR-005 — Personal Use

Each account is one person's private log; there is no sharing between accounts, admin role or "owner" account.

### NFR-006 — Data Portability

The user must be able to export data in a portable CSV format.

### NFR-007 — Future Migration Awareness

The data access layer should be isolated enough to support a future migration from Cloudflare D1 to serverless Postgres.

## Scope

### Product

- Personal body metrics tracker; each account keeps its own data.
- Mobile-first interface.
- Separate screens (Home, History, Trends, Settings) behind a bottom tab bar, and Entry as a full-screen route (`0033-use-bottom-navigation.md`).

### Measurements

- One record per date per account, with date-based create/edit behavior.
- Required field: weight.
- Optional fields: body fat percentage, muscle percentage, resting metabolism, waist, sleep hours, disposition (1–5), notes, and the body-state fields energy (1–5), alcohol (0–3), off-protocol and sick, which are off by default (`0053-body-state-measurement-fields.md`).
- BMI calculated from the user's height; body fat mass and muscle mass calculated when possible.

### Weekly Analysis

- Weeks run Monday to Sunday; the current week can be partial.
- Compare the partial current week against the previous full week.
- Show weekly averages, absolute variation, and percentage-point variation for percentage metrics.
- Show metric direction as up/down/stable, in a neutral tone, or goal-relative green and amber for targeted metrics (`0031-use-neutral-variation-color.md`, ADR 0054), without health advice, diagnosis, recommendations, or motivational interpretation.
- Show the weekly registration count against a 7-day target, with the recorded days (`0035-use-seven-day-weekly-target.md`).
- Show trend charts in the Trends screen only (`0030-allow-charts-in-trends.md`).

### Data Management

- Store data in Cloudflare D1.
- Export records to CSV; import historical data from CSV, upserting by date.

### Reminders

- A daily Web Push reminder at a time the user picks, sent only when the day has no measurement, on the devices that turned it on (`0050-daily-logging-reminder-via-web-push.md`).
- A water reminder at each water check when the user is behind their water pace, on the devices that turned it on (`0062-water-intake-with-pace-reminders.md`).

### Water

- Off by default per account: water logs from containers or any amount, today only, against a daily target spread over a drinking window, with only daily totals leaving the app through the collector and MCP (`0062-water-intake-with-pace-reminders.md`).

### Authentication

- Sign-in with GitHub or Google, linked by verified email, with open sign-up on the first sign-in (`0044-multi-user-accounts-with-oauth-sign-in.md`).
- Server-side sessions; data routes protected; logout available.

### Deployment

- Full deployment on Cloudflare: one Worker serves the API and the built web app, with D1 for persistence (`0040-serve-the-web-app-from-the-api-worker.md`).

## Non-Goals

The app does not provide:

- password or email sign-in, sharing data between accounts, or role-based access control;
- Google Sheets integration or push sync to external services; a read-only pull of a user's measurements with a personal token, through the collector endpoint or the MCP server, is allowed (`0047-read-only-collector-endpoint-authorized-by-personal-tokens.md`, `0048-read-only-mcp-server-authorized-by-personal-tokens.md`);
- offline-first behavior;
- charts outside the Trends screen and advanced chart features (`0030-allow-charts-in-trends.md`);
- automatic recommendations, health diagnosis or body composition interpretation, including suggesting a target, deadline or weekly rate for a goal (`0054-weight-goal-with-optional-secondary-targets.md`);
- training or diet tracking (except alcohol intake as a measurement-noise explainer, `0053-body-state-measurement-fields.md`, and water intake, `0062-water-intake-with-pace-reminders.md`), or any other intake or habit such as coffee, steps or protein;
- desktop-optimized dashboards;
- a native mobile app;
- notifications other than the daily logging reminder and the water reminder, such as a weekly progress summary (`0050-daily-logging-reminder-via-web-push.md`, `0062-water-intake-with-pace-reminders.md`);
- serverless Postgres, a planned later migration.

Ideas outside this scope, such as optional measurement time, offline-first logging, Google Sheets backup, moving averages or goal phases (goals themselves are in scope, FR-017), are in [future ideas](product/future-ideas.md).

## Scope Rule

If a feature does not help the user log measurements, log water, view weekly progress, import history, export backup, or protect personal data, it is not implemented.
