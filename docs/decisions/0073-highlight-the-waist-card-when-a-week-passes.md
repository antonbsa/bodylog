---
status: Accepted
area: web
amends: ["0051"]
---

# 0073 — Highlight the Waist Card When a Week Passes

## Status

Accepted

## Context

Waist is measured about once a week, so on most days Entry said nothing about when it was last taken. ADR 0051 separates cards from the page by fill alone, with no border, and gives highlights the neutral palette, which leaves no way to make one card stand out. A clock icon and stronger hint text alone were too weak in a prototype.

## Decision

- **The waist card in Entry is the one exception to "Cards have no border".** While the last waist is 7 to 13 days before the open date and the field is empty, the card has a soft accent border and a light accent tint, and its input a stronger tint of the same color. Every other card, and this one in any other state, follows 0051.
- **The accent, not a status color.** Green and amber mean toward and away from a goal (ADR 0054), and red means an error. A neutral border read as an outline rather than a highlight.
- **It ends after two weeks**, so it never becomes permanent for someone who stopped measuring, and no text tells the user to measure.

## Consequences

- The accent gains a use, listed in [UI direction](../product/ui-direction.md#accent).
- Another field that wants the same highlight needs its own decision, since it works by being rare.
