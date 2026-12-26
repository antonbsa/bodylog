---
status: Accepted
area: web
supersedes: ["0003"]
amends: ["0030", "0033"]
---

# 0074 — Give Wide Screens Their Own Layout

## Status

Accepted

## Context

[ADR 0003](0003-defer-desktop-optimized-dashboard.md) deferred a desktop layout until the mobile workflow was complete, and it now is. On a computer every screen is the phone's 520px column. History squeezes up to seven metrics into 12px text, and Trends shows one metric at a time beside empty space.

Weighing in and logging happen on the phone. A computer is where the user reads: how the week compares, how a metric evolved, what happened on a given day.

The weekly card on Home and the metric picker in Trends list the same metrics. Drawn as separate wide screens, Home leaves most of its width empty, and the reason for a "Rose 0.1 kg" chip sits on another screen. The approved layout is described in [UI direction](../product/ui-direction.md#wide-screens).

## Decision

- **From 1024px of viewport width, by width alone.** A tablet in landscape gets the desktop layout; narrower screens keep the phone's. Touch targets stay at 44px and nothing depends on hover. Form sheets still follow the pointer ([ADR 0065](0065-type-in-form-sheets-not-dialogs.md)).
- **Same product, same identity.** Data, names, calculations, colors and typography are the phone's. Seeing metrics together is the only thing the wide layout adds.
- **A sidebar replaces the tab bar.** It holds the button that logs or edits today, the destinations and, when there is something to say, the sync status. Content is left-aligned up to 1120px; Settings keeps the 520px column. Entry and Goal stay full pages in the phone's column, without the sidebar.
- **Home absorbs Trends.** Each row of the weekly card continues to the right as that metric's chart, all on one time axis, 90 days by default. Bands mark the current week and the one before it, the two the chip compares. `/trends` stays valid and opens Home with weight expanded, so links and window resizing keep working.
- **One day cursor.** Pointing at a day shows that day's value in every chart. Touch holds and drags, as on the phone. The charts are a single tab stop where the arrow keys move between recorded days and Escape clears. Clicking a chart never opens Entry.
- **One metric expanded at a time.** The whole collapsed row expands it; once open, only its header collapses it, so a click on the chart being read doesn't close it. The open metric alone keeps the accent color, and the others shrink to muted lines.
- **One chip per metric, one meaning.** A chip always compares with the previous week. The change over the period is plain, uncolored text ("In 90 days: 1.5 kg less"), and the chart labels the two weekly averages it comes from.
- **Metrics counted in days keep days as their bar height.** Joint pain, alcohol and the two flags ([ADR 0073](0073-count-event-metrics-in-days.md)) form their own group under the averages, because a taller bar there means more days and not a higher level. Each has one row while its field is on, even without an occurrence. Joint pain is a single row that names the week's joints, and opening it offers each joint. The levels are toned only in the open row.
- **Every chart shares whole weeks.** The time axis starts on a Monday, or on the 1st of the month when the bars are monthly, and ends on the Sunday of the current week, so bars and lines meet the same bands. The averages still use exactly the chosen period, as on the phone.
- **History is one table.** Every shown metric has a column, the header stays in view, each week starts with its averages, and notes are readable in the row. The Simple / Detailed switch is only for narrow screens.
- **Bottom sheets become popovers or dialogs.** A calendar, the container list and the Settings choices open in a popover on their button; the joint picker and the import preview in a centered dialog.
- **Browser history works as on any site.** Screens push entries instead of replacing them, and saving or deleting in Entry returns to the screen it was opened from. Leaving Entry or Goal with unsaved edits asks first, at every width.

## Consequences

- ADR 0030's single chart limited to Trends, and ADR 0033's bottom bar, now describe narrow screens only.
- Home and History have two layouts to maintain and test. The rules behind the numbers must stay shared, so the two can't disagree.
- Home loads every measurement on wide screens, as Trends does.
- Blocking navigation needs React Router's data router in place of `BrowserRouter`.
- Metabolism and BMI are in neither Trends nor the weekly card, and stay out of the merged Home.
- Alternatives not taken: four separate screens as on the phone, an icon-only rail or a top bar, a layout chosen by pointer type, Entry in a side panel (its scrolling and footer are tuned for iOS), and keyboard shortcuts in the first version.
