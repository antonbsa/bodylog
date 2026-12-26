---
status: Accepted
area: web
supersedes: ["0026"]
amends: ["0034"]
amended-by: ["0065", "0066", "0075"]
---

# 0051 — Adopt Tailwind and shadcn/ui as the Design System

## Status

Accepted

Supersedes [0026 — Use Radix UI Components](./0026-use-radix-ui-components.md) and amends [0034 — Support Light, Dark and System Themes](./0034-support-light-dark-and-system-themes.md) (typography only).

## Context

Each screen sets its own spacing, text sizes and buttons in plain CSS, so the app drifts out of alignment whenever one screen changes: three button implementations (one below the 44px touch target on Login and 404), inconsistent dialog action order and type, 20px and 16px screen gutters, row heights of 48, 52, 56 and 64px, and secondary text barely smaller than the main text. Radix Themes (ADR 0026) is kept for behavior, but most of its visual layer is overridden in `styles.css`, so the styling lives in two places.

## Decision

Replace Radix Themes with Tailwind CSS 4 and shadcn/ui on Radix primitives, and refresh the look with them. Each control is built once from shadcn's components, which follow shadcn's look and are overridden only where a mobile touch UI requires it. Keeping Radix Themes with more overrides was rejected: it leaves the styling in two places.

- **Components.** shadcn/ui, `vega` style, `neutral` base color, Phosphor icons.
- **Font.** Manrope, bundled by the app through `@fontsource-variable/manrope` (no font CDN), with `tabular-nums` on numbers. Geist and Geist Mono are removed; API token details use the system monospace stack. This replaces the typography line of 0034; its theme mechanism stands.
- **Colors.** The primary blue stays (`#0969da` light, `#58a6ff` dark); backgrounds, text, borders and highlights use shadcn's neutral palette. Cards have no border: the page background is a soft gray in light (`oklch(0.97 0 0)`) and `oklch(0.18 0 0)` in dark, under white and `oklch(0.22 0 0)` cards.
- **Scale.** Tailwind's default names and values, with every value outside this subset removed from `@theme`:
  - Spacing: 4, 8, 12, 16, 24, 32.
  - Text: `xs` 12 (notes and helper text, metadata, chart axes), `sm` 14 (secondary values, section titles), `base` 16 (row labels, values, inputs, buttons), `xl` 20 (dialog and sheet titles), `3xl` 30 (page title).
  - Radii: from `vega`.
  - Numeric display exceptions, the only text sizes outside the subset, kept in `@theme` for these uses alone: Início hero (today's weight) `5xl` 48px, Tendências stats `2xl` 24px, calendar day cells `lg` 18px.
- **Touch overrides.** One button size, 48px tall with 16px text, in `primary`, `secondary` and `danger` plus the text-only `plain` and `plain-danger` (no fill, no border, like iOS's Cancel: Registro's header "Cancelar" and its "Excluir medida"); it replaces `.btn`, `.btn.ghost`, `.reg-save` and the dialog overrides, with no larger page-level size. Any tap target is at least 44px and body text is 16px.
- **Dialogs.** Stacked full-width actions with the safe action first (our rule, overriding shadcn's mobile footer order), and one title and description style for alert and plain dialogs.
- **Layout.** 16px screen gutter on every screen; a section title sits 16px above and 8px below its card.
- **Dark mode.** `theme.ts` stays the mechanism (`data-theme` plus `prefers-color-scheme`); Tailwind's `dark` variant is bound to it.
- **Tokens.** `apps/web/src/styles/tokens.css` becomes the `@theme` source: shadcn's semantic color variables plus the scale. Arbitrary values (`p-[13px]`) are flagged by lint.

## Consequences

- Migration is incremental: Tailwind and the per-screen CSS coexist, and the foundation checks Tailwind's preflight against the screens not yet migrated. Until the last migration, Radix Themes remains as the legacy layer on those screens.
- Each step is its own sub-issue and PR, in this order, and a migrated screen has its CSS file removed:
  1. Foundation: Tailwind with `@theme` from `tokens.css`, shadcn setup (`vega`, neutral) with `Button`, `Dialog`, `AlertDialog` and `Sheet`, Manrope, the lint rule against raw values, and the fixes to the 32px Login and 404 buttons and the dialog action order.
  2. Ajustes.
  3. Registro.
  4. Início, Histórico and Tendências.
  5. Login, Privacy and 404, then the removal of Radix Themes, Geist and the leftover per-screen CSS.
- A value outside the scale fails lint, so screens can't drift apart again.
- `docs/product/ui-direction.md` states the rules and the prototype is redone in the new look; the prototype loads Manrope from Google Fonts because it is a standalone page.
- Color fine-tuning beyond the primary blue and shadcn's neutral palette is a later change.
