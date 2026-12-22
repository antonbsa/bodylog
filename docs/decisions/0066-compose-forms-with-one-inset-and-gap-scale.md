---
status: Accepted
area: web
amends: ["0051", "0065"]
---

# 0066 — Compose Forms with One Inset and Gap Scale

## Status

Accepted

## Context

ADR 0051 closed the scale of values but gave no rules for composing them. Forms reserved an empty error line that added up with the other gaps, leaving 56px before a dialog's buttons against 24px in a confirmation, and sheets inset their content 24px while screens use 16px.

## Decision

- **Sheets inset their content 16px**, the screen gutter of 0051: bottom sheets and form sheets, header labels included. Dialogs keep 24px.
- **A form has 24px between its content and its buttons**, as a confirmation does.
- **An error line takes space only while there is an error.** The content below moving when one appears is accepted. This replaces the reserved line that kept a form still, and in a form sheet the fields are now 16px apart by their own gap.
- **The rules live in [design-system.md](../product/design-system.md)**: which component to use for each case and which gap goes between which blocks.

## Consequences

- A dialog grows when an error appears, so being centered, its buttons move.
- Entry and Goal rows keep their errors in the hint's place, which already takes no extra line.
