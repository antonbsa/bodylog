# Changelog

All notable changes to Weekilo are listed here, newest release first, following [Keep a Changelog](https://keepachangelog.com/). How it is kept current is in [Cut a release](docs/operations/cut-a-release.md).

## [Unreleased]

### Added

- You can get a summary of your week every Sunday evening, with your average weight, how it changed and how far you are from your goal. Turn on "Weekly goal summary" under Settings > Reminders on each device.
- You can delete your account yourself, under Settings > Delete account. It removes the account and everything in it at once and can't be undone, so export your measurements first if you want to keep them.

### Changed

- On a computer or a tablet in landscape, a sidebar replaces the bottom tab bar, the browser's Back button returns to the previous screen, and saving a day opened from History brings you back to the same place in the list. Calendars and lists of options open next to their button.
- On a computer or a tablet in landscape, Home shows every metric's week next to its chart, 90 days by default, so Trends is no longer a separate screen there. Point at a day to read it in all the charts at once, or open a metric for a larger chart, its change over the period and its weekly averages.
- On a computer or a tablet in landscape, History is one table with weight, body fat, muscle, waist, metabolism, sleep and mood side by side, each week's averages and the text of your notes, without switching between Simple and Detailed.
- The water reminder is easier to act on: it rounds how far behind you are and counts it in your own container, such as "about 1,650 ml behind on water (≈ 1½ × Bottle)".
- Trends shows joint pain and alcohol as bars of how many days they happened in each week or month, instead of an average, and now also shows off-protocol weigh-ins and days you were sick. Joint pain opens on all joints together, and a single record is enough to see the chart.
- Home's "This week" card counts the days you had alcohol or pain in each joint, with the joint's highest level, instead of averaging them, and shows last week's count beside them. It also shows off-protocol weigh-ins and days you were sick when there was one in either week.
- In Trends, tapping anywhere on "% / kg" switches to the other unit.
- The waist field stands out when a week has passed since your last waist measurement, and goes back to normal after two weeks or once you fill it in.
- The waist field shows your last waist measurement and how many days ago you took it, even when the previous day has none.

### Fixed

- Going back or forward to another screen no longer throws away what you typed in Entry or Goal without asking first.
- The daily reminder arrives in your language instead of always in Portuguese.
- The legend of the Trends line charts says "Day" in your language instead of always in Portuguese.
- The privacy policy lists everything you can record, including height, energy, joint pain, illness, alcohol, goals and water.
- History no longer shows a second scrollbar that moves the tab bar up when days have notes or flags.

## [0.10.0] - 2026-12-23

### Changed

- You sign in once more after this update, and the theme, the History view and the calendar's first day go back to their defaults on each device. Open the app online before updating, so changes made offline are sent first.
- The old address, `bodylog.antonbsa.dev`, is being switched off. If your installed app or an AI agent still uses it, move to [weekilo.antonbsa.dev](https://weekilo.antonbsa.dev).

## [0.9.0] - 2026-12-22

### Changed

- BodyLog is now called Weekilo and lives at [weekilo.antonbsa.dev](https://weekilo.antonbsa.dev), with the same accounts and data. To move an installed app: let it sync and turn its reminders off, then install Weekilo from the new address, sign in with the same account and turn the reminders back on.
- The exported CSV file is named `weekilo-measurements.csv`.

## [0.8.0] - 2026-12-22

### Added

- Each metric has its own icon beside its name on Home, Trends, the measurement and goal screens and the list of visible fields, and Lose, Gain and Maintain each have one too.

### Changed

- Settings is now a short list: each row shows what is set (your goal, water target, reminder time, visible fields) and opens its own screen.
- Height, language, units, theme and the calendar's first day moved to Settings > Preferences, and CSV import and export and AI agents have their own screens.
- The reminder time is now called "Weigh-in time" and says what it does: when the reminder to log arrives and when water reminders start.
- "End goal" is at the end of the goal page, which opens from the Goal row in Settings.
- In the Trends metric list, the current metric is marked by its background instead of a check.
- With two or three secondary targets on Home, each block shows its status beside the average, and the unit only there.
- The highlight of a segmented choice slides to the option you tap: the period and unit on Trends, the theme, Simple / Detailed on History, and the 1 to 5 scales when you log a measurement, which are now one connected strip with a fine line between the options.
- Copying a URL, a command, a token or the agent instructions turns the copy icon into a check for a moment.
- Buttons and rows respond as soon as you press them, the tab you open turns from gray to blue, and messages at the bottom fade out instead of vanishing.
- Fields that appear as you fill in a goal or pick painful joints open smoothly, the Trends chart moves its line and dots to a new metric, unit or period, the Home goal bar glides to a new average, and loaded content fades in over its placeholder.
- On a phone, each screen fades in when you open it, and the page behind a sheet darkens as the sheet slides up instead of before it.
- Holding a finger on a button, a tab or a settings row no longer selects its text.
- On a phone, tapping a filled field selects its whole value, so what you type replaces it; leave without typing and the value stays. Tap again to edit it from the end instead. With a mouse, fields work as before.
- The buttons on the sign-in screen sit as close together as stacked buttons elsewhere in the app.
- The goal line on Trends shows together with the averages when you open the app, instead of a moment later, and also offline.
- Lists that slide up from the bottom, section titles, icon buttons and the "Try again" message now look the same on every screen, "Set a goal" on Home reads as a link and "Revoke" on an API token is a full-size button.

## [0.7.0] - 2026-12-22

### Added

- The installed app opens without a network, still signed in, and shows your last-known Home, History and Trends.
- You can log, edit and delete measurements offline: they show as pending and sync the next time the app is open and online.
- The measurement screen shows an Offline badge next to its mode badge while you have no connection.
- If a record changed elsewhere while you were offline, your change is kept aside and you choose to apply it or discard it.
- A line above the tab bar shows when you're offline, while your changes sync, and confirms once they're saved.
- Settings opens offline with your goal and API tokens still shown; actions that need a connection (goal changes, reminders, CSV export and import, API tokens) are disabled until you're back online.
- Language, units, height, reminder time and visible fields can be changed offline and sync when you reconnect.
- Tapping the tab you are already on scrolls its screen back to the top.
- You can turn on Water in Settings, choose a daily target (with a suggestion), a stop-drinking time and your containers, then log each drink from a card at the top of Home: a glass fills with your water and a line marks where you should be by now, with how far behind pace you are. One tap adds your default container, the arrow beside it offers the rest, and a message after each log lets you undo it. The pencil beside them lets you add any amount or remove some of it, so a wrong tap or a forgotten drink is easy to fix; the day's total never goes below 0.
- An AI agent or script with your API token can read how much water you drank each day, even while Water is off; single drinks and containers stay in the app.
- Water works offline: drinks and Undo are kept on your phone, move the card's total and pace at once, and sync when the app is open and online. The Water switch, target and stop time can be changed offline too.
- With Water on, a device can turn on a water reminder in Settings, separate from the daily one. It follows what you log: when you should have finished your next container and haven't logged it, it tells you how far behind you are, in ml and containers, repeats every 2 hours until you log, and opens Home when tapped. If only the last container is missing, it reminds you 2 hours before your stop-drinking time.

### Changed

- "Cancel" sits in the same place and looks the same on the measurement screen, the goal screen and the short forms; the goal screen's title now shows beside it, at the top.
- Forms and sheets are tighter and more even: less empty space before buttons, the same margin as the screens, and helper text at one distance under its label. An error now takes space only while it shows.
- The height form no longer repeats its title above the field.
- The Home goal bar shows a pace window around where you should be today, and how many days are left to the deadline.
- Body fat, muscle and waist goals appear as tiles with a small gauge that shows whether you are behind, on pace or ahead.
- An info button on the Home card explains how to read it with your own numbers, including how much variation each goal accepts.
- On a phone, adjusting today's water, adding or editing a container, creating an API token and editing the height, water target, stop time or reminder time open as a tall sheet with Cancel and the save button at the top, so the keyboard never covers them or makes the screen jump; with a mouse they stay dialogs.
- After an update, the app reloads itself to the new version once you have no unsaved edits and nothing is syncing.

### Fixed

- Another page on the same domain can no longer import, change or delete your data, or sign you out, through your signed-in session.
- A note starting with `=`, `+`, `-` or `@` no longer runs as a formula when you open the CSV export in a spreadsheet, and it still imports back unchanged.
- In an account that shows feet and inches, saving your height without changing it no longer shifts it by a centimeter.
- A slow or unresponsive push service no longer delays other people's daily reminders.
- Visible fields and the other screens of the tab bar always open at the top, instead of at the height you had scrolled the previous screen to.
- Coming back to Settings from a screen you opened there, such as visible fields or the goal, returns you to where you were in the list.
- In History, the note, off-protocol and sick icons line up from one day to the next, even on a day that has only some of them.
- In an account that shows pounds or inches, editing a goal (for example to add a deadline) no longer nudges its target weight, tolerance, pace or waist target by a rounding step.

## [0.6.0] - 2026-12-14

### Added

- BodyLog is available in English, Portuguese (pt-BR) and Spanish; you pick the language in Settings, and new accounts start in your device's language.
- Weight and lengths can be shown and entered in kg and cm or in lb and inches, chosen per account in Settings.
- Numbers, dates and error messages follow the language you chose.
- CSV import accepts Spanish column headers.

### Changed

- Screen addresses are now in English (for example /entry, /history, /trends and /settings), so old bookmarks to the Portuguese addresses no longer open the screen.
- The text of the MCP server, the CSV import format page and the import agent prompt is now in English.
- API error responses carry a stable error code, and their text is in English.

### Fixed

- Holding a finger on the Trends chart no longer scrolls the page or selects text.
- In a Lose or Gain goal, a muscle target is a minimum and body fat and waist targets a maximum, so a target you already meet shows as reached instead of behind.

## [0.5.0] - 2026-12-13

### Added

- The app icon shows a badge for the daily reminder until today's measurement is logged, and the reminder notification closes once it is.

### Changed

- Updates to the app are applied without fully closing it first.
- Writes made while offline fail right away instead of waiting indefinitely.
- When your session expires, the app returns to the login screen.

### Fixed

- Unexpected server errors are logged with their cause, which makes problems easier to diagnose.

## [0.4.0] - 2026-12-08

### Added

- A daily logging reminder: turn it on in Ajustes, pick a time, and get a push notification on days you haven't logged yet.
- A weight goal in Ajustes, with a start date you can set in the past and optional targets for body fat, muscle and waist.
- Início's Today card becomes a 7-day overview with goal progress, and weekly chips turn green or amber against the active goal.
- Tendências draws the goal line on the chart.
- Registro records energy, alcohol, off-protocol weigh-ins, sick days and pain from 1 to 5 per joint; Início and Tendências show their averages, and CSV export and import carry them.
- Ajustes can turn off optional measurement fields you don't track, hiding them across Registro, Início, Tendências and Histórico.
- AI agents connected over MCP can read your goals.

### Changed

- A refreshed look across the app: the Manrope font, a softer background, borderless cards, larger buttons and reworked dialogs and sheets.
- Copying the MCP URL confirms with a toast.

### Fixed

- The arrow keys no longer pick a metric and close the Tendências metric sheet.
- The Histórico view switch is centered in Safari.

## [0.3.1] - 2026-11-30

### Fixed

- Production deploys run again after the 0.3.0 deploy failed at startup, so this is the first release to ship the 0.3.0 changes.

## [0.3.0] - 2026-11-30

Its production deploy failed at startup; the changes below shipped with 0.3.1.

### Added

- AI agents can read your measurements through a read-only MCP server, authorized by a personal API token; Ajustes has a guide showing how to connect each client.
- Ajustes can copy ready-made instructions for an AI agent to turn your data into an importable CSV, backed by a public page describing the import format.
- Histórico has a simple and a detailed view; the detailed one is a compact table.
- Tendências lets you pick the metric from a sheet, and shows body fat and muscle in kg as well as %.
- Ajustes can start the date picker calendar on Sunday.
- Screens show skeletons while they load, and buttons show a spinner while they work.

### Changed

- An empty cell in an imported CSV now keeps the stored value instead of clearing it, and a row without weight is accepted for a date that already has a record.
- Registro shows its mode (new or editing) in the header, hints the calendar on the date label, and moves to the next field when a number reaches its digit limit.
- Atualizar stays disabled until the record differs from the stored one, and the central button shows a pencil when today already has a record.
- The calendar and import sheets slide down when closed.

## [0.2.0] - 2026-11-22

### Added

- Sign in with GitHub or Google; each account has its own data, and accounts sharing a verified email are linked.
- Height and time zone are set per account.
- Ajustes can create named personal API tokens.
- A collector endpoint accepts measurements authorized by a personal API token.
- CSV import matches columns by name and shows a validated preview before saving.

### Changed

- Sign-in is by account instead of a single shared password.

## [0.1.0] - 2026-11-19

### Added

- Log daily bioimpedance measurements, with derived values and a weekly summary on the dashboard.
- History of the last 30 measurements, with deletion behind a confirmation.
- CSV import and export.
- Single-user password sign-in that keeps its session in an installed iOS app.
- A mobile layout with bottom navigation and a Trends screen.
- Installable as a PWA, refreshing its data when reopened.
- A new app icon and a not-found page.

[Unreleased]: https://github.com/antonbsa/weekilo/compare/v0.10.0...HEAD
[0.10.0]: https://github.com/antonbsa/weekilo/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/antonbsa/weekilo/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/antonbsa/weekilo/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/antonbsa/weekilo/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/antonbsa/weekilo/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/antonbsa/weekilo/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/antonbsa/weekilo/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/antonbsa/weekilo/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/antonbsa/weekilo/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/antonbsa/weekilo/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/antonbsa/weekilo/releases/tag/v0.1.0
