# Product

What Weekilo is for, who uses it, how it behaves and how it keeps running. For how it is built see the [architecture overview](architecture/overview.md); for how the screens look see the [UI direction](product/ui-direction.md) and its [prototype](product/prototype/mobile-redesign.html), which stay as reference for the interface.

## The Problem

Daily bioimpedance readings were kept in a Google Sheets spreadsheet. A spreadsheet stores and calculates well, but on a phone it makes the daily entry slow, and reading how this week went against the last one means scrolling to the right row and trusting formulas the owner maintains by hand. A scale reading is taken in seconds, so a logging flow that takes longer gets skipped, and a week with gaps gives an average nobody can read at a glance.

## Who It's For

People who weigh themselves on a bioimpedance scale most days and want a private history of those readings on their phone. The app was built for its owner, and anyone can sign in with a GitHub or Google account and keep a history of their own. The phone, installed as an app, is the primary platform and the one the design serves first; a computer is where they read, with a layout of its own from 1024px of width ([ADR 0074](decisions/0074-give-wide-screens-their-own-layout.md)).

## Alternatives

- **The spreadsheet.** Storage and formulas work, but logging and reading the week on a phone are slow, which is why Weekilo replaces it. Its history imports from CSV, so nothing is lost by switching.
- **The scale's own app.** It records readings, but it keeps them inside the vendor's account and is built around single readings rather than weekly averages against the previous week.
- **Doing nothing.** Without a record there is no trend, only the number on today's screen.

## Value Proposition

Logging a day takes one screen and one required value, and Home shows this week's averages against the last full week without any calculation. The data stays portable: it imports from and exports to CSV, and personal API tokens let an AI agent read it.

## Core Flows

The signed-in app has four screens (Home, History, Trends, Settings) behind a bottom tab bar, or three behind a sidebar on wide screens, where Home takes in Trends, and a full-screen Entry route ([ADR 0033](decisions/0033-use-bottom-navigation.md), [ADR 0074](decisions/0074-give-wide-screens-their-own-layout.md)).

### Sign In

- The user opens the app and, when not signed in, sees the login screen with a link to the [privacy policy](https://weekilo.antonbsa.dev/privacy), which opens signed in or not.
- The user taps "Sign in with GitHub" or "Sign in with Google" and authorizes Weekilo on the provider.
- The first sign-in creates the account; a later one returns to it, and so does the other provider when it reports the same verified email.
- The user lands on Home. If the user cancels on the provider or the sign-in fails, the login screen shows a message for that case.

### Read the Week on Home

- The "Last 7 days" card shows the 7-day weight average. With an active goal it adds the remaining distance (with the days left to the deadline), the status and a progress track from the start to the target with today's pace window, secondary targets as tiles with a pace gauge, and an info button that explains the card with the user's own numbers, including each targeted metric's accepted variation; without a goal it offers "Set goal", and an account with no record offers "Log today".
- The "This week" block shows the current week's averages and how they moved against the previous full week. Alcohol, joint pain and the off-protocol and sick flags show how many days they happened instead, with the previous week's count beside them ([ADR 0073](decisions/0073-count-event-metrics-in-days.md)).
- Its header shows the recorded days as day dots, the count against the weekly target and the count of the comparison week.
- On wide screens each metric of the block continues into its chart, so Home also does what Trends does on a phone ([ADR 0074](decisions/0074-give-wide-screens-their-own-layout.md)).

### Log a Daily Measurement

- The user taps the central add button, and Entry opens on today.
- The user enters at least the weight, and any of the optional fields the account shows.
- On saving, the app returns to Home (on wide screens, to the screen Entry was opened from) and confirms with a toast; Home and History reflect the record.

### Edit or Delete a Measurement

- The user opens Entry from a History row, from "Edit" on Home, or by changing the date on Entry. A date with a record loads its values.
- Saving updates that day's record. "Delete measurement" asks for confirmation, then deletes the record and returns as saving does.

### Browse the History

- History lists weekly cards, newest week first, loading older weeks on demand. Each card shows the week's period, its recorded days and its averages.
- A row opens in edit mode. A "Simple / Detailed" switch changes every card between the short and the table view.
- On wide screens all weeks share one table instead, with a column for each metric the account shows and the text of each note.

### Follow Trends

- Trends draws one metric at a time over a chosen period: a line chart, with the goal line when a goal is active, or bars of how many days it happened for joint pain, alcohol and the off-protocol and sick flags ([ADR 0073](decisions/0073-count-event-metrics-in-days.md)).
- On wide screens there is no separate screen. The charts of every metric sit in Home's weekly card, on one time axis, 90 days by default. Pointing at a day shows it in all of them, and opening a metric gives a larger chart, its change over the period and its weekly averages as a table.

### Set a Weight Goal

- In Settings the user opens "Goal" and picks Lose, Gain or Maintain with a target weight, optionally with a deadline or weekly pace, and optional targets for body fat, muscle and waist.
- The goal starts today unless the user picks an earlier start, and "End goal", at the end of the same page, ends it while keeping its history ([ADR 0054](decisions/0054-weight-goal-with-optional-secondary-targets.md)).

### Receive the Daily Reminder

- The user turns on "Remind me to log" under Settings > Reminders on a device, which asks for notification permission, and picks a time; the first time it is 07:00.
- At that time, a device whose account has no measurement for the day gets a notification and an app-icon badge; tapping it opens Entry on today. Logging the day, from any device, clears both.

### Receive the Weekly Goal Summary

- With an active goal, the user turns on "Weekly goal summary" under Settings > Reminders on a device.
- On Sunday at 20:00, that device gets the week's average weight, how it changed and an encouraging line on the goal; tapping it opens Home ([ADR 0072](decisions/0072-weekly-goal-summary-via-web-push.md)).

### Track Water Today

1. The user turns on "Track water" under Settings > Water; the account starts with a suggested daily target, a 21:00 stop-drinking time and one 500 ml container, which the user adjusts before adding the containers they drink from.
2. Home shows a water card first, with today's total, the target and whether the user is on pace or behind, and by how much in ml.
3. Each time the user drinks, they tap the container they used; a message after each log offers "Undo". The pencil adds any amount to today's total or removes some of it.
4. With the water reminder on for a device, a notification at each water check reports the shortfall when the user is behind; tapping it opens Home ([ADR 0064](decisions/0064-water-intake-with-pace-reminders.md)).

### Import and Export CSV

- To export, the user taps "Export CSV" under Settings > Import and export and downloads every record as a manual backup.
- To import, the user optionally copies the agent instructions from the same screen to an agent that converts the spreadsheet into the documented CSV, then picks the file under "Import CSV". The app shows a preview with new, updated and invalid rows, and writes only after the user confirms.

### Connect an AI Agent

- Under Settings > AI agents the user creates a named personal API token, shown once and copied to the clipboard.
- An agent or script that presents the token reads the user's measurements, goals and daily water totals, read-only, through the collector endpoints or the MCP server; "How to connect" gives the steps for a Claude.ai connector and for Claude Code.
- The user revokes a token after a confirmation.

## Behavior Rules

Formulas, field limits, units, week boundaries and the CSV format are defined in [Measurements](reference/measurements.md); the routes and error codes are in the [API contract](reference/api-contract.md). The rules below are what a user can rely on or be surprised by.

### Measurements

- There is one measurement per date per account. Choosing a date that already has one edits it instead of creating a second.
- Only the weight is required; every other field is optional, and a day can be saved without any of them.
- Each account can hide any optional field in Settings, except weight. Hiding only changes what the screens show: a record holding a value in a hidden field shows it filled and editable, and the API, CSV and agent endpoints keep every field ([ADR 0052](decisions/0052-hideable-optional-measurement-fields.md)).
- Energy, alcohol, the off-protocol flag and the sick flag are off by default and appear only after the account turns them on. A flagged measurement still counts in every average, trend and comparison ([ADR 0053](decisions/0053-body-state-measurement-fields.md)).
- The waist field in Entry shows the latest waist recorded before the open date and how many days before it that was, however old it is. The empty field is highlighted from 7 to 13 days, then returns to normal; nothing tells the user to measure.
- Joint pain is an optional field, off by default. The user picks the joints that hurt that day and gives each a level; a picked joint left without a level is not recorded ([ADR 0058](decisions/0058-joint-pain-per-joint.md)).
- A value outside the [limits](reference/measurements.md#fields) is rejected before saving, in the form and in the API.
- BMI uses the height set in Settings; while it is unset, BMI shows "—" and Settings asks for it on the "Preferences" row. Body fat and muscle in kg appear in Entry and Trends, and the derived values are not listed in History.
- Weight and lengths display in the account's units, kg or lb and cm or in, and numbers and dates follow the interface language ([ADR 0056](decisions/0056-english-base-language-with-pt-br-and-es-translations.md), [ADR 0057](decisions/0057-per-account-weight-and-length-units.md)).

### Weeks and Comparison

- Averages use only the days that have a value for that metric, so a missing day never counts as zero, and a week with no value for a metric shows "-" for it ([weekly rules](reference/measurements.md#weekly-average-rules)).
- The current week is compared while it is still partial against the previous full week, and the interface marks it as partial. A metric is stable when its change rounds to zero at the displayed precision ([ADR 0039](decisions/0039-compute-weekly-variation-in-the-ui.md)).
- Variations are neutral in color unless an active goal targets the metric, when they turn green or amber on Home. Trends stays neutral. The app gives no health advice, diagnosis or motivational reading of a change, except the encouraging text of the weekly goal summary ([ADR 0031](decisions/0031-use-neutral-variation-color.md), [ADR 0054](decisions/0054-weight-goal-with-optional-secondary-targets.md), [ADR 0072](decisions/0072-weekly-goal-summary-via-web-push.md)).
- The weekly target is a number of recorded days, shown as the count and the day dots ([weekly rules](reference/measurements.md#weekly-average-rules), [ADR 0035](decisions/0035-use-seven-day-weekly-target.md)).
- Home shows the weekly averages of the metrics the account shows, and the days of the event metrics: alcohol always, and one row per joint with pain and per flag that occurred in either compared week. On wide screens, joint pain is one row that opens to its joints, and every event metric the account shows keeps its row. Charts exist only in Trends ([ADR 0030](decisions/0030-allow-charts-in-trends.md)) and in Home on wide screens.
- History shows the weight, body fat and muscle of each day, with "—" for a missing value, and a note, off-protocol or sick icon when the record has one, unless the account hid that field. The detailed view and the wide table add waist, metabolism, sleep and mood. A selected Trends metric that gets hidden falls back to weight.
- Empty states say so: History with no records shows "No measurements yet." and a "Log today" action, and Home shows "-" for averages the current week has no records for.

### Goals

- An account has at most one active goal. Maintain takes a tolerance and no deadline or pace; Lose and Gain take no pace, a deadline or a weekly rate, but never a deadline and a rate together. The app never suggests a target, deadline or rate.
- Secondary targets are limits in every goal type: muscle is a floor, body fat and waist are ceilings, so one already met at the start reads as reached while it holds ([ADR 0054](decisions/0054-weight-goal-with-optional-secondary-targets.md)).
- A goal can't be created before the account has a weight record, because its start reference is the 7-day average ending on the start date.
- Changing a goal's targets with a later start closes the active goal the day before and opens a new one, so the history of past goals is kept; ending a goal also keeps it.

### Accounts and Sessions

- Anyone can sign up on the first sign-in. Each account sees and edits only its own data, on every screen, in the CSV export and in the import; two accounts can record the same date.
- Sessions last 30 days and renew while in use, ending at most 180 days after sign-in. Signing out ends the session on the server, so a copied cookie stops working ([ADR 0044](decisions/0044-multi-user-accounts-with-oauth-sign-in.md)).
- An unverified provider email never joins an existing account; it always creates a separate one.

### Import and Export

- Import identifies columns by header name, accepts the spreadsheet's own names and `,` or `;` delimiters, and requires only the date and weight ([ADR 0043](decisions/0043-import-csv-by-column-name-with-validated-preview.md)).
- Nothing is written until the user confirms the preview, and cancelling changes nothing. With invalid rows, the user chooses between importing only the valid ones and cancelling; the valid rows are written all together or not at all.
- An imported row replaces only the fields whose cell has a value, so an empty cell never erases stored data, which also means a CSV can't turn a flag off or clear a joint's pain ([ADR 0049](decisions/0049-empty-csv-cell-keeps-the-stored-value.md)).
- The export holds every record and every optional field, whether or not the account hides it, and works without any Google Sheets link.

### Reminders

- The reminder is per device: turning it on, or off, affects that device only, while the time is shared by the account's devices that have it on.
- It is sent at the chosen time on the device's clock and only when that day has no measurement; it is written in the account's language and never sent by a preview environment.
- Where push isn't available, for example on iOS outside an installed app, the switch is disabled with a line saying to install the app. With permission denied it stays off with a line about allowing notifications ([ADR 0050](decisions/0050-daily-logging-reminder-via-web-push.md)).
- A device can also turn on the water reminder, independent of the daily one. At each water check it gets a notification, up to 15 minutes later, only when today's total is below expected water, stating the approximate shortfall: in ml, to the nearest 50 and at least 50, and in halves of the default container with its name, left out below a quarter of a container; its switch is disabled while Water is off; it replaces the previous water reminder, sets no badge and is never sent with Water off, once the target is reached, or by a preview environment.
- A device can also turn on the weekly goal summary, independent of the reminders. It arrives on Sundays at 20:00 on the device's clock, whatever the reminder time, and covers the week from Monday to that day. It is sent only with an active goal and at least one measurement in the week, and never by a preview environment; it sets no badge.
- The summary is written in the account's language and units and follows Home's goal rules. Its text is encouraging: an unfavorable status is worded as the distance left, never named, and never described as good progress ([ADR 0072](decisions/0072-weekly-goal-summary-via-web-push.md)).
- Besides these three, no notification exists, and there is no weekday choice or snooze.

### Water

- Water is off for every account until the user turns it on in Settings; with it off, Home shows no water card.
- The water target is 500–10,000 ml. The "Suggest" action fills 35 ml/kg × the latest weight rounded to 100 ml, as a common rule of thumb the user may ignore; it is never applied on its own.
- A user has 1 to 6 containers, each named (1–30 characters, unique among theirs) with a capacity of 10–3,000 ml, and exactly one is the default. The last container can't be deleted, and deleting the default makes the smallest remaining one the default. The first container is a 500 ml one named in the account's language when Water is turned on. Adjusting today's water adds a whole number of ml in the same range or removes up to today's total, which never goes below 0.
- Water is always in ml, whatever the account's units.
- A log belongs to the local date when it is made, in the user's time zone at that moment; a later time zone change doesn't move it. There is no way to log for another time or date or to edit a log; "Undo" deletes the log just made, and editing or deleting a container leaves past logs unchanged.
- The stop-drinking time must be later than the reminder time on the same day; Settings refuses a change to either that breaks this while Water is on.
- Expected water rises linearly from zero at the reminder time to the target at the stop-drinking time. The pace is "Target reached" once the total reaches the target, "On pace" while it reaches expected water, and otherwise "Behind" by the shortfall in ml.
- The user is expected to log a container when it is finished. The first water check after a log is when expected water reaches today's total plus one default container, and checks repeat every 2 hours until the next log. When one default container or less is missing to the target, there is a single check 2 hours before the stop-drinking time. No check falls within 2 hours of the latest log or the reminder time, and the stop-drinking time is not a check.
- Daily water totals stay readable by a token with Water off.
- Entry, the weekly averages and comparison, History, Trends and CSV carry no water ([ADR 0064](decisions/0064-water-intake-with-pace-reminders.md)).

### Agent Access

- A user holds at most three tokens, each with a name unique among theirs. A token is shown once, and revoking it stops it at once.
- A token reads measurements, goals and daily water totals and nothing else: the session cookie doesn't authorize the collector endpoint or the MCP server, a token authorizes no other route, and nothing they offer writes data ([ADR 0047](decisions/0047-read-only-collector-endpoint-authorized-by-personal-tokens.md), [ADR 0048](decisions/0048-read-only-mcp-server-authorized-by-personal-tokens.md)).
- The public page `/import-format.md` describes the CSV format as instructions for an agent.

### Interface

- Interface text is English with pt-BR and es translations, chosen per account. It follows the system's light or dark theme unless the user picks one ([ADR 0034](decisions/0034-support-light-dark-and-system-themes.md)).
- The app can be installed on a phone. It opens offline with the last-known data, and measurements can be logged, edited and deleted offline: they show as pending and sync when the app is open and online ([ADR 0063](decisions/0063-offline-first-logging-with-a-persisted-cache-and-an-outbox.md)). Water logs and Undo work offline too, and the water card counts pending logs in its total and pace ([ADR 0064](decisions/0064-water-intake-with-pace-reminders.md)). Profile settings, including the Water switch, target and stop time, can be changed offline and sync later; turning Water on for the first time, container edits, the reminder switches, API tokens, CSV import and export, goal editing, sign-in and account deletion need a connection.
- Every screen has loading, empty and error states, and the interface avoids gamified fitness visuals and generic motivational copy.

## Non-Goals

- Password or email sign-in, sharing data between accounts, and roles or an admin account; a person without a GitHub or Google account can't sign in yet ([#226](https://github.com/antonbsa/weekilo/issues/226)).
- Google Sheets integration or syncing out to external services. Reading a user's data with a personal token is allowed ([ADR 0047](decisions/0047-read-only-collector-endpoint-authorized-by-personal-tokens.md), [ADR 0048](decisions/0048-read-only-mcp-server-authorized-by-personal-tokens.md)); CSV covers backup.
- Charts outside Trends ([ADR 0030](decisions/0030-allow-charts-in-trends.md)), except on Home on wide screens ([ADR 0074](decisions/0074-give-wide-screens-their-own-layout.md)).
- Recommendations, health diagnosis or interpretation of body composition, including suggesting a goal target, deadline or rate ([ADR 0054](decisions/0054-weight-goal-with-optional-secondary-targets.md)).
- Training or diet tracking, except alcohol intake as an explanation for a noisy reading ([ADR 0053](decisions/0053-body-state-measurement-fields.md)) and water intake ([ADR 0064](decisions/0064-water-intake-with-pace-reminders.md)), or any other intake or habit such as coffee, steps or protein.
- A native mobile app.
- Notifications other than the daily logging reminder, the water reminder and the weekly goal summary.

## Sustainability

### Cost To Run

As of 2026-12: the app is meant to run inside the free allowances of Cloudflare (Worker, D1, cron trigger) and Backblaze B2 (the daily backup, with the daily caps set to $0 so an overrun fails instead of billing), so the monthly bill is $0. The owner is the only user, so no usage figures are recorded and the first limit to break is unknown; the cost step beyond the free plans has not been measured.

### Who Carries It

Free, solo-maintained, and funded as a personal and portfolio project. It holds while the free allowances do and the owner keeps using it; nothing depends on revenue.

### Success Metrics

None recorded: the owner is the only user, so there are no usage figures to report.

### Dependencies And Risks

| Dependency                                              | If it changes or ends                                                                                                                                                                                                                                               |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloudflare (Workers, D1, cron triggers)                 | The whole app and its data live there; leaving means a new host and a migration of the database, with the CSV export as the exit path. Free-plan limits or pricing changes are the first cost risk.                                                                 |
| GitHub and Google OAuth                                 | Sign-in stops for that provider; the other keeps working, and a person with a single provider loses access until it returns. Google's consent screen must stay published for non-test users ([ADR 0044](decisions/0044-multi-user-accounts-with-oauth-sign-in.md)). |
| Backblaze B2                                            | The daily backup stops; the data is still in D1, with Time Travel covering a bad write ([ADR 0042](decisions/0042-scheduled-encrypted-d1-exports-to-backblaze-b2.md)).                                                                                              |
| Web Push services (the browser vendors' push endpoints) | The reminder stops for that platform, and logging keeps working. iOS delivers it only to the installed app ([ADR 0050](decisions/0050-daily-logging-reminder-via-web-push.md)).                                                                                     |

### Data And Privacy

The app keeps the name, verified email and identifier from the GitHub or Google account, the measurements, height, goals and water intake the user records, and a session cookie, with no advertising or analytics. Each account reaches only its own data, and the daily encrypted backup is kept for 30 days. The user edits or deletes any measurement in the app and exports everything as CSV; deleting the account under Settings removes it and all its data at once, with no copy kept beyond the backups ([ADR 0071](decisions/0071-delete-accounts-for-real.md)). The [privacy policy](https://weekilo.antonbsa.dev/privacy) at `/privacy` is the statement users see.

### End Of Life

If the app is shut down, each user can export every record as CSV from Settings beforehand, and the file imports back into any tool that reads the [documented format](reference/measurements.md#csv-format).

### Scope And Roadmap

Current scope is what this page describes. Ideas under consideration:

- [#226](https://github.com/antonbsa/weekilo/issues/226): sign in with an email link or one-time code.
- [#227](https://github.com/antonbsa/weekilo/issues/227): 7-, 14- and 30-day moving averages.
- [#228](https://github.com/antonbsa/weekilo/issues/228): month-over-month comparison.
- [#229](https://github.com/antonbsa/weekilo/issues/229): a cue when a weekly average rests on few measurements.

Open issues and milestones are in the [issue tracker](https://github.com/antonbsa/weekilo/issues).
