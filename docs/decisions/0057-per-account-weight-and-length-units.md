---
status: Accepted
area: product
---

# 0057 — Per-account Weight and Length Units

## Status

Accepted

## Context

Weight and lengths can only be entered and read in kg and cm. Someone who weighs themselves in pounds or measures their waist in inches converts by hand. The fields already carry their unit in the schema and API (`weight_kg`, `waist_cm`, `height_cm`), and CSV, MCP and the collector depend on that.

## Decision

- **Two account preferences.** `users.weight_unit` (`kg` | `lb`) and `users.length_unit` (`cm` | `in`), both NOT NULL, set in Settings next to the language (ADR 0056). They default to metric for everyone, independent of language, because a unit derived from locale would guess wrong for many users; a derived default is out of scope.
- **Storage stays canonical.** Values are stored in kg and cm, and the API, MCP, collector and CSV keep those units, so no consumer changes and existing data needs no migration.
- **Conversion lives in root `domain/`.** Input in lb or in converts to kg or cm rounded to 2 decimals, and height in feet and inches converts to whole cm. The web only calls these functions, so the rule is unit-tested once.
- **Height is entered as ft and in** when the length unit is `in`; every other length (such as waist) is in inches.
- **Display precision is 1 decimal for lb and in**, which round-trips: a displayed value converted back and displayed again is unchanged. Limits are converted for display.
- **Fat and muscle mass follow the weight unit.** BMI stays computed in kg/m² and unitless to the user.
- **Stone is not supported.**
- **No lb/in import.** CSV import stays in kg and cm (ADR 0056).

## Consequences

- A user can enter and read weight in lb and lengths in inches without any change to stored data, the API or exports.
- Every screen that shows a weight or length reads the account's unit and goes through the shared formatting, so a new field needs a unit decision once.
- The weekly variation, goals and trends convert at display time only, so comparisons never mix units.
