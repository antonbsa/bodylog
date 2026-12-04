---
status: Accepted
area: product
---

# 0052 — Hideable Optional Measurement Fields

## Status

Accepted

## Context

Registro, Início, Tendências and Histórico show all seven optional fields (body fat, muscle, resting metabolism, waist, sleep, disposition and notes) to every account, although only weight is required (ADR 0009). Accounts that don't track some of them see empty inputs and cards, and the upcoming body-state fields (joint pain, energy, alcohol and two context flags) would add more clutter to everyone.

## Decision

- **Per-account list of enabled fields.** `users.measurement_fields` stores the optional fields an account has switched on. NULL means the default set, which is today's seven fields, so existing accounts see no change and a field added later starts hidden without a data migration.
- **Always shown.** Weight and the date are not part of the list and cannot be hidden.
- **Display only.** Hiding a field changes what the screens show. API payloads, CSV export and import, the collector and the MCP server keep every field.
- **Stored values survive.** A record that holds a value in a hidden field shows it filled and editable in Registro, and saving never drops a value. A hidden field is shown again only from Ajustes.
- **Exposed on the session user.** `GET /api/auth/session` returns the list with the user and `PATCH /api/me` updates it, since ADR 0046 rejected a separate `GET /api/me`.

## Consequences

- Each account sees only the fields it tracks, and new fields can ship hidden by default.
- Screens that list fields (Registro, Início, Tendências, Histórico) read the preference from the session user.
- Alternatives not taken: a per-device `localStorage` setting (doesn't follow the account across devices), a list of hidden fields (a new field would start visible for everyone), and a per-record "add field" button (out of scope).
