---
status: Accepted
area: product
amends: ["0012", "0030", "0031"]
amended-by: ["0062"]
---

# 0054 — Weight Goal with Optional Secondary Targets

## Status

Accepted

## Context

The app shows how each metric moves but never relative to what the user is aiming for. `0012-use-neutral-variation-interpretation.md` and `0031-use-neutral-variation-color.md` keep every variation in one neutral tone because no goals exist, so "going up" can't read as progress or regression, and the product lists goals as a non-goal. The user wants to say "72 kg at 15% body fat by March", see whether the current trend is on pace, and know which goal applied to a past period. `0030-allow-charts-in-trends.md` bans "ideal" bands or targets on Tendências, which would also rule out drawing the user's own target.

## Decision

- **Goal model.** Each user has at most one active goal with a type chosen explicitly: Perder (lose), Ganhar (gain) or Manter (maintain), and a required target weight. For Perder and Ganhar the pace is a deadline, a weekly rate (kg/week) or neither; deadline and rate are interchangeable (deadline = distance ÷ rate) and mutually exclusive. With neither, the app shows only the remaining distance and no pace status. The app never suggests a default rate, since that would be a health recommendation.
- **Manter.** Target weight ± a user-defined tolerance (kg), no deadline and no rate. Status is "Na faixa" or "Fora da faixa".
- **Secondary targets.** Zero or more of body fat (%), muscle (%) and waist (cm), each holding only a value. They inherit the weight goal's deadline (or the date implied by its rate) and take their direction from the start value vs the target; secondary metrics are auxiliary, so a missing record never blocks the goal. In a Manter goal each one is a limit rather than a destination, eased by the pace margin (±0.3 pp or ±0.5 cm) as its noise allowance: muscle is a floor ("mín."), body fat and waist are ceilings ("máx."), whatever the start, and their weekly chips take the same side (rising muscle, falling body fat or waist is toward). Inside reads "Na faixa"; short of the limit shows a neutral flag and the remaining distance, since it may not have arrived yet. This is the one place the app reads a direction into a body metric, an owner's exception to the no-interpretation rule: deriving the side from start vs target was tried first and inverted guardrails set on the far side of the current value (a 42.76 % muscle start with a 42 % target read as "at most 42 %").
- **Start reference and current value.** The user chooses the goal's start date (default today, never in the future, never before the first weight record and never before the previous goal ended), so a goal can start where the effort really started; it is both the validity start and the pace start, and the start weight is never typed, since the records already hold it. The start reference of weight and of each targeted metric is the 7-day calendar average ending on the start date, falling back to the metric's latest record on or before it; a secondary metric with no record by then takes its first record after the start date, and one never recorded keeps no start value, so its target tracks the remaining distance only; with no weight record a goal can't be created, which is why the start can't precede the first one. The active goal keeps its own start once its first records are deleted: saving it there again is allowed, and a metric whose records are gone keeps the start value the goal stored. The current value is the 7-day calendar moving average ending today, not the last 7 records, to absorb daily noise.
- **Expected line and pace status.** The expected value is a straight line from the start point to the target at the deadline, or start ± rate × elapsed weeks. The current value against today's expected value gives "Adiantado", "No ritmo" or "Atrasado", where "No ritmo" is within a fixed margin of ±0.3 kg, ±0.3 pp or ±0.5 cm. The margins are app constants, not user settings.
- **Status precedence.** "Meta atingida" when the current value reaches or passes the target in the goal's direction; otherwise, when the deadline has passed, "Prazo encerrado" with the remaining distance and no pace label; otherwise the pace status; otherwise only the distance. Status is computed from the data and never stored, and the app never closes or converts a goal on its own.
- **Versioning by validity periods.** Saving a changed goal with start date S closes the active one with `end_date` = S - 1 and opens a new one from S; when S is not after the active goal's start, or only S changed, saving overwrites it with the new start date instead, since a start-only change corrects when the goal began and a version would floor every later start at S; an unchanged goal with the same start is a no-op, except one that started today, which is saved again so its references pick up the day's records. The form defaults S to the active goal's start, so editing keeps the pace; moving it to today restarts it. "Encerrar meta" sets `end_date` without opening another. Any date resolves to the goal in force then, and past goals stay readable through the history endpoint and the MCP tool.
- **Storage.** A `goals` table with validity periods and the start references, not a goal snapshot on each measurement. A snapshot would duplicate the goal on every row, miss goal changes on days without a record, and leak goal columns into CSV import/export, validation and MCP. A partial unique index keeps at most one row with no `end_date` per user.
- **Goal-relative color.** With an active goal, chips and statuses of metrics that have a target are green when moving toward the goal and amber when moving away; "Estável", metrics without a target, and everything when no goal is active stay neutral. Red stays reserved for errors. An arrow, a status icon or the text always remains, so color is never the only signal, and copy stays factual.
- **Target line.** A target line (or expected path) on Tendências that the user chose is not an "ideal band" in the sense of `0030-allow-charts-in-trends.md`: the app still draws no band of its own and never interprets the line.
- **Progress track on Início.** The Início card draws each targeted metric's progress as a track from its start reference to its target, with today's expected point as a tick (Manter: the accepted range, the tolerance band for weight). It is a progress meter for the user's own goal, not a chart: `0030-allow-charts-in-trends.md` still keeps charts on Tendências only.
- **Still no recommendations.** The app gives no health advice, diagnosis or motivational copy, never labels a change "good" or "bad", and never proposes a target, deadline or rate.

## Consequences

- `0012-use-neutral-variation-interpretation.md`: the expected-outcome and "no goals" wording is narrowed; the ban on recommendations and health interpretation remains.
- `0031-use-neutral-variation-color.md`: neutral tone stays the default; with an active goal, metrics that have a target use goal-relative green and amber.
- `0030-allow-charts-in-trends.md`: the "no targets" rule yields to a user-chosen target line; bands and interpretation remain out.
- The API gains `GET/PUT/DELETE /api/goal` and `GET /api/goals?from&to`, and the MCP server gains a read-only `list_goals` tool; the collector endpoint and CSV stay without goals.
- Goal shapes live in root `types/`, and validation, the 7-day average, the expected line and status rules in root `domain/`, reused by the API, the web app and later the weekly summary.
- This change delivers the model, the API, the MCP tool and the Ajustes section; the Início 7-day overview and goal-relative chip colors (#125), the Tendências target line (#126) and the weekly push summary (#127) follow in their own issues.
- Goal phases and goals for sleep, disposição or resting metabolism stay out of scope.
