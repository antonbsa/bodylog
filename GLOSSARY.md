# Weekilo

Logs each account's daily bioimpedance scale readings and shows how each week compares with the one before.

## Accounts

**User**: One account, with its own Measurements that no other account sees. Created on the first sign-in; its display name and email come from the provider.

_Avoid_: owner, member, profile (for the account itself)

**Identity**: A provider account (GitHub or Google) that signs in as a User, unique by provider and the provider's user id. A User can have more than one.

_Avoid_: login, provider account (in code)

**Session**: A signed-in browser, stored server-side and identified by the `weekilo_session` cookie. It lasts 30 days, renews while in use and ends at most 180 days after sign-in, or at logout.

_Avoid_: token (that's the cookie's value, not the session)

**Personal API token**: A named secret a User creates in Settings for an external client or agent, which reads that User's measurements, goals and daily water totals through the collector endpoints or the MCP server (goals through the MCP server only) and nothing else; shown once at creation and stored only as a hash. A User holds at most three; revoking one deletes it. It never manages tokens, so creating and revoking always need a Session.

_Avoid_: API key, access token, session token

## Reminders

**Reminder**: The daily Web Push notification asking the User to log today's Measurement. Its time (`HH:MM`), labeled "Weigh-in time" in the app, belongs to the account and applies to every device; it is turned on per device, independently of the **Water reminder** and the **Weekly summary**. It is sent at that time in the user's time zone, and not when that local date already has a Measurement.

_Avoid_: alert, notification (for this feature in general), alarm

**Weekly summary**: The Web Push notification a device with it on gets on Sunday at 20:00, with the Week's average weight and an encouraging line on the active Goal. It is sent only with an active Goal and a Measurement in the Week.

_Avoid_: weekly reminder, weekly report

## Goals

**Goal**: The User's weight target, of type Perder, Ganhar or Manter, with an optional pace (a deadline or a weekly rate) and optional Secondary targets. A User has at most one active Goal; saving a change closes it yesterday and opens a new one today, so any date resolves to the Goal in force then. Whether it is reached is computed, never stored.

_Avoid_: objective, plan, diet

**Secondary target**: A target value for body fat (%), muscle (%) or waist (cm) inside a Goal. It inherits the Goal's deadline and is a limit in every goal type: a floor for muscle, a ceiling for body fat and waist.

_Avoid_: sub-goal, extra goal

**Start reference**: The value of a metric when a Goal was saved: the 7-day calendar average ending that day, or the latest record when that window is empty. The expected line runs from it to the target.

_Avoid_: baseline, initial weight

**Pace status**: How the current 7-day average compares with the value expected today on the line to the target: "Adiantado", "No ritmo" (within ±0.3 kg, ±0.3 p.p. or ±0.5 cm) or "Atrasado". A Secondary target already within its limit at the start has no pace. Manter uses "Na faixa" / "Fora da faixa" (a secondary target there is eased by the same margin); "Prazo encerrado" and "Meta atingida" take precedence.

_Avoid_: score, grade, performance

**Pace window**: The band around today's expected value, ± the margin, drawn on the weight bar. It is clipped to the track, and its position moves from the start toward the target as the deadline nears, so it shows the time elapsed. The Pace status compares the 7-day average with it: inside is "No ritmo", past it toward the target is "Adiantado", before it is "Atrasado". Only a Perder or Ganhar goal with a pace has one.

_Avoid_: tolerance (that is Manter's band), range

**Goal progress**: Per targeted metric, its current 7-day average, Pace status, remaining distance and expected value on a given date; computed, never stored.

_Avoid_: goal summary, goal state

## Screens

**Home**: The first tab, at `/`: the current week's averages and event days, the goal overview and, when Water is on, today's water. On wide screens it takes in **Trends**: each metric's week continues into its chart. Labeled "Início" in pt-BR.

**History**: The tab at `/history` that lists recorded days as week cards, newest first. Labeled "Histórico" in pt-BR.

**Trends**: The tab at `/trends` that charts one metric at a time over a period; on wide screens the address opens **Home** with weight expanded. Labeled "Tendências" in pt-BR.

**Entry**: The full-screen route at `/entry?date=YYYY-MM-DD`, outside the tab layout, where a Measurement is created or edited. Labeled "Registro" in pt-BR.

_Avoid_: registration screen

**Settings**: The tab at `/settings`, an index whose rows open the goal page and the subscreens under `/settings/` (water, reminders, visible fields, preferences, CSV import and export, AI agents), plus logout. Labeled "Ajustes" in pt-BR.

## Water

**Water log**: An amount of water in ml the User records at the moment of logging, which belongs to that moment's local date, kept even if the time zone later changes. It is logged by tapping a **Container** or adding any amount, and keeps its amount when its Container changes. It may be negative to correct the day's total (the **Daily water total** never goes below 0); it is never edited, only deleted by Undo.

_Avoid_: drink (clashes with alcohol), entry, intake (for a single log)

**Container**: A named vessel the User drinks from, with a capacity in ml. Exactly one of the User's Containers is the default.

_Avoid_: cup, bottle (for the concept)

**Daily water total**: The sum of one date's **Water logs**, the only water value that leaves the app.

_Avoid_: hydration, water intake (when meaning this number)

**Water target**: The daily amount of water the User aims to drink, set by them. The app's suggestion is a rule of thumb the User may accept, never applied on its own. It is not a **Goal**.

_Avoid_: water goal

**Drinking window**: The part of the day **Expected water** is spread over, from the **Reminder** time to the User's stop-drinking time.

**Expected water**: How much the User should have drunk by a moment of today: zero at the start of the **Drinking window**, rising linearly to the **Water target** at its end.

**Water pace**: Whether the **Daily water total** reaches **Expected water** now: "On pace", or "Behind" by the shortfall in ml.

_Avoid_: progress, score

**Water check**: A moment of the **Drinking window** when the next default **Container** should be finished, that is, when **Expected water** reaches the **Daily water total** plus its capacity, and every 2 h after that. When one default Container or less is missing to the **Water target**, it is once, 2 h before the window end. It never falls within 2 h of the latest **Water log** or the window start; the window end is not one.

**Water reminder**: The Web Push notification a device with it on gets at a **Water check** when the User is behind the **Water pace**; separate from the **Reminder**.

_Avoid_: hydration alert

## Measurements

**Measurement**: The readings recorded for one date: weight (required), and optionally body fat %, muscle %, resting metabolism, waist, sleep hours, disposition (1–5) and notes, plus the body-state fields energy (1–5), alcohol (0–3) and the off-protocol and sick flags, which every account starts with hidden, and joint pain (1–5 per joint picked that day), which every account starts with hidden too. Each User has at most one per date; selecting a date with a Measurement edits it.

_Avoid_: entry (for the record: Entry is the screen), record (in UI copy), weigh-in

**Joint pain**: The pain of the last 24 hours in the joints the user picks on a Measurement in Entry, from a fixed catalog of 14 (joint plus side, plus neck and lower back), each with a level from 1 (leve) to 5 (forte). A joint without pain is not picked, and a picked joint without a level is not recorded; there is no per-account list of joints (ADR 0058).

_Avoid_: pain field, joint field

**Derived values**: Values calculated from a Measurement and never stored: BMI (from weight and the user's height; none while it is unset), body fat kg and muscle kg (from weight and the matching percentage, when present).

_Avoid_: computed fields, metrics (when meaning only these)

**Event metric**: A metric read by how many days it happened, not by its average: joint pain, alcohol, and the off-protocol and sick flags (ADR 0073).

_Avoid_: flag metric, bar metric

**Occurrence**: A date whose **Measurement** records an **Event metric** as having happened: the flag set, a joint with a level, or alcohol above none. A date counts once, however many joints hurt.

_Avoid_: event (for the date), episode

## Weeks

**Week**: Monday to Sunday in the user's time zone, which follows their device (`America/Sao_Paulo` until it first reports one). Its averages use only the days that have a Measurement, and each metric ignores days where it is missing.

_Avoid_: last 7 days, rolling week

**Current week**: The Week containing today. It is usually partial, and its averages cover only the days recorded so far.

_Avoid_: this week's total

**Comparison week**: The full Week right before the Current week, the one the Current week is compared against.

_Avoid_: last week (ambiguous with the last seven days), baseline

## Changes

**Variation**: The difference between the Current week's average and the Comparison week's average for one metric, shown with a direction (up, down or stable), never as good or bad. It is neutral in tone; once the goal display ships (ADR 0054), a metric that has a target under an active Goal is green toward the Goal and amber away from it. It is stable when the difference rounds to zero at the displayed precision.

_Avoid_: progress, improvement, delta (in UI copy)

**Percentage points**: The unit of a Variation in a percentage metric (body fat %, muscle %): the plain difference between two percentages, shown as "p.p.", not a percentage of a percentage.

_Avoid_: percent change (for these metrics)

## Offline

**Outbox**: The device's queue of measurement changes made without a connection, one entry per date, sent to the server while the app is open and online (ADR 0063).

_Avoid_: sync queue, pending mutations

**Water queue**: The device's append-only queue of **Water logs** and their deletions waiting for the server, sent like the **Outbox** but never collapsed per date (ADR 0064).

**Failed change**: A queued change the server refused, or an Outbox entry skipped because the server's record changed after the offline edit. An Outbox entry keeps the user's values until they re-apply or discard it; a refused **Water queue** entry can only be discarded.

_Avoid_: sync error
