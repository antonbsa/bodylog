---
status: Accepted
area: product
amends: ["0030", "0053", "0058"]
---

# 0073 — Count Event Metrics in Days

## Status

Accepted

## Context

Trends draws every metric as a line of daily values and weekly averages ([ADR 0030](0030-allow-charts-in-trends.md)). That suits weight or sleep, which have a value every day. Joint pain, alcohol, illness and off-protocol weigh-ins happen on some days and not on others, and the question they answer is how often and when.

An average misleads there. Pain has no level 0 ([ADR 0058](0058-joint-pain-per-joint.md)), so a knee that hurt at level 4 on one day of the month averages 4.0, the same as one that hurt every day. The two flags have no average at all, so [ADR 0053](0053-body-state-measurement-fields.md) left them out of Trends, and the minimum of three records hides a metric whose single occurrence is already information.

## Decision

- **Four event metrics.** `offProtocol`, `sick`, `jointPain` and `alcohol` are read as occurrences: a date with the flag set, a joint with a level, or alcohol from 1 to 3. Alcohol "none" is not an occurrence. The other metrics keep the line, the averages and the comparison.
- **Bars that count days.** In Trends an event metric is a bar chart, still one metric at a time. The height is always the number of days with an occurrence, never a level or a percentage: with few records a percentage reads "100%" from a single day. The number of recorded days is given beside the count instead.
- **Weeks, then months.** A bar is a Monday-to-Sunday week while the window has up to 182 days, and a calendar month above that. The window's start moves back to the start of its first week or month, so the first bar is never cut short.
- **Vertical scale.** Weekly bars use a fixed 0 to 7, so one day looks small and metrics and periods compare. Monthly bars fit the highest month, from 0 and in whole numbers, since 0 to 31 would flatten nearly everything.
- **Empty stretches are data.** A fixed period shows all its weeks, zeros included, and is shortened only at the account's first measurement. "All" starts at the first occurrence of what is shown. There is no minimum number of records. A period without an occurrence shows an empty chart and a total of 0; only a metric that never occurred shows a message instead.
- **Intensity is secondary.** Pain and alcohol bars stack their days by level, in tones of the primary blue from light to strong. The tones carry no judgment ([ADR 0031](0031-use-neutral-variation-color.md)). The flags use one tone.
- **All joints first.** Joint pain opens on "All joints", which counts each day with pain once, at that day's highest level; the joint select still shows one joint. ADR 0058 rejected a score that mixes joints, and a count of days is not one.
- **Totals, not averages.** The Trends summary shows the days in the period out of the recorded days, and the date of the last occurrence. It covers exactly the bars on screen and has no comparison of the first and last week.
- **Unsynced changes count.** Trends includes changes still waiting to sync in the bars, the summary and the table: leaving out what the user just recorded would look like an error.
- **The same reading on Home.** In the weekly card, alcohol and each joint show the number of days, with the highest level for joints, instead of an average. A flag gets a row only when it occurred in one of the two weeks. The previous week's count stands in plain text in place of the variation chip: the current week is partial, and unlike an average, a partial count against a full week would read as a drop until Sunday.

## Consequences

- ADR 0030's "one line chart" now means one chart, a line or bars. ADR 0053's "Averages and charts" point no longer covers alcohol and the flags on these two screens, and ADR 0058's per-joint averages leave them too. Their other points stand.
- `GET /api/trends` returns the two flags, and the weekly dashboard returns day counts for the event metrics.
- A null flag can't tell "didn't happen" from "forgot to mark it", and a day recorded before the field was turned on counts as a recorded day without an occurrence.
- History, CSV, the collector and MCP don't change.
- A new field has to be classified as an event metric or not before it enters Trends.
- Alternatives not taken: keeping alcohol as a line, daily bars for short periods (the height would change meaning with the period), bars as a share of recorded days, one "Context" metric joining the two flags, and a single-tone bar that shows the level only on touch.
