---
status: Accepted
area: web
amends: ["0037"]
amended-by: ["0061"]
---

# 0059 — Organize the Web Source by Route with Shared Conventions

## Status

Accepted

Amends [0037 — Use TanStack Query for Server State](./0037-use-tanstack-query-for-server-state.md): its `api/` fetchers and hierarchical keys stay, but screens no longer call them or the query client directly.

## Context

The web source grew without a layout rule. Screens sit flat in `screens/`, and their components, whatever their scope, share `screens/components/`. View logic for single screens lives in a global `utils/`. File names mix PascalCase, camelCase and kebab-case, and imports mix `@/` with relative paths, up to `../../../../` to reach root shared code. Screens call `api/` fetchers and the `QueryClient` directly, so cache invalidation is scattered across them.

The layout follows the twitch-radar web app (route folders, `@/`-only imports, per-resource hooks) and keeps what BodyLog already does better.

## Decision

- **Route folders.** `apps/web/src/routes/<route>/index.tsx` per route, with that route's components, hooks and logic beside it; a nested route is a nested folder. Code that two or more routes use goes in `components/` (shared UI), `components/shell/` (app frame: tab bar, tab layout, auth shell), `hooks/` (shared hooks) or `lib/` (shared non-React logic). `screens/` and `utils/` go away.
- **File names.** Kebab-case everywhere in `apps/web/src`, hooks included (`use-session-user.ts`), matching shadcn's `components/ui/`. Exported identifiers keep their casing: PascalCase components, camelCase hooks and functions.
- **Imports.** `@/` for every import inside `apps/web/src`, never `./` or `../`. Root shared code has its own aliases: `@domain/*` (root `domain/`), `@contracts/*` (root `contracts/`, today `types/` until its rename) and `@errors` (root `infra/errors.ts`). `@types` is avoided: it is the DefinitelyTyped scope. The API uses the same three aliases for root shared code and keeps relative paths inside `apps/api/src`.
- **Reads and writes.** Per-resource hooks (`useQuery`, `useMutation`) own cache invalidation and cache updates; route code never imports `api/` fetchers or touches the `QueryClient`. Fetchers stay in `api/<resource>.ts`, hierarchical keys in the `api/` query-keys module, and the session user stays in the Query cache.
- **Tests.** They stay under root `tests/`, not colocated.

Not adopted from the twitch-radar layout:

- **Mirrored wire types.** The web app does not copy API shapes: the root `contracts/` and `domain/` are the single source for the API and the web, so the two cannot drift.
- **A React user context.** The session user lives in the Query cache, so it refetches, invalidates and clears on logout like any other server state.
- **An i18n string catalog.** This is a single-language pt-BR personal app, so strings stay inline in the components that render them.

## Consequences

- No file moves with this decision: they land in the milestone issues. #161 adds the aliases, rewrites relative imports and replaces the `utils/` ESLint override with a rule rejecting `./` and `../`; #162 creates the route folders and renames files to kebab-case; #165 moves reads and writes into per-resource hooks and can back the rule with an ESLint restriction on `api/` imports from routes.
- 0037's rule narrows: `api/` functions remain the query functions, but only hooks call them.
- `docs/architecture/overview.md` names concepts instead of `apps/web/src` paths and links here for the layout.
