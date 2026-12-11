---
status: Accepted
area: web
amends: ["0059"]
---

# 0061 — Give Every Web Route Folder the Same Layout

## Status

Accepted

Amends [0059 — Organize the Web Source by Route with Shared Conventions](./0059-web-source-layout-and-conventions.md): its route folders keep their `index.tsx`, but the files beside it now sit in fixed subfolders by kind.

## Context

ADR 0059 put each route's components, hooks and logic flat beside its `index.tsx`. `settings/` now holds 22 files and `home/` 7, while `goal/`, `not-found/` and `privacy/` hold one, so a route's size decides how hard it is to find a file and no rule says where a new one goes. A file's kind (component, hook, pure logic) is visible only from its extension and prefix, and nothing stops React from leaking into logic that tests import directly. Two route modules (`settings/api-tokens.ts`, `trends/trends.ts`) also share a file name with an `api/` module, which makes search results and editor tabs ambiguous.

## Decision

- **A route root holds only `index.tsx`.** Everything else sits in a subfolder.
- **Three reserved subfolders.** `components/` holds `.tsx` UI, `hooks/` holds `use-*` hooks only, and `lib/` holds pure logic with no React. These are the names the shared layer in `apps/web/src` already uses, so one vocabulary covers both.
- **Any other subfolder is a nested route.** It has its own `index.tsx` and the same layout, as `settings/fields/` does.
- **Subfolders exist only when non-empty.** `goal/`, `not-found/` and `privacy/` stay a single `index.tsx`, and `login/` gains only `lib/`.
- **File names are unique across `apps/web/src`**, except `index.tsx`. The two collisions become `settings/lib/api-token-details.ts` and `trends/lib/trend-metrics.ts`.
- **Imports stay `@/`-only.** A nested route may import from its parent route folders, and sibling routes may not import from each other: code two routes share moves to the shared layer of ADR 0059.
- **Growth path.** A crowded `components/` gets section subfolders (`components/<section>/`), or the section becomes a nested route when it has its own screen.
- **Rejected.** Renaming `routes/` to `pages/`: `routes` matches react-router vocabulary and the nested-route-as-nested-folder rule, and the routes-scoped ESLint restrictions keep matching unchanged. Other folder names (`parts/`, `logic/`, prefixed `_components/`): reusing the shared-layer names gives one vocabulary and makes promotion to the shared layer a plain move, and the editor ambiguity that could add is handled by the unique-file-name rule.
- **Enforcement.** The "web route layout" block in `tests/infra/repo-conventions.test.ts` fails on a loose file in a route root, a non-reserved subfolder without `index.tsx`, a `hooks/` file without the `use-` prefix, a `.tsx` file in a route `lib/`, and a duplicate file name. ESLint rejects `react` and React-only packages imported from any `lib/` folder in `apps/web/src`. The sibling-import rule is documented only; no route imports a sibling today.

## Consequences

- A new file has one obvious home, and a route's components, hooks and logic are separable at a glance.
- Pure logic stays importable from unit tests without React, now checked by lint instead of by habit.
- Every route file moved, so `git blame` needs `--follow`, and branches that touch route files conflict on the paths.
- Paths grow one segment, which `@/` imports absorb.
