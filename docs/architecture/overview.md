# Architecture Overview

How BodyLog works end to end and why. What it does for the user is in [Product](../product.md); the HTTP surface, the tables and the measurement rules are in [API contract](../reference/api-contract.md), [Database](../reference/database.md) and [Measurements](../reference/measurements.md); the reasoning behind each choice is in the [decisions](../decisions/README.md).

## In Short

BodyLog is a small Cloudflare-based web application.

```txt
React/Vite PWA
      ↓
Hono API on Cloudflare Workers
      ↓
Cloudflare D1
```

The application is designed for mobile-first usage, and simple weekly analysis of body metrics.

## Repository Structure

The repository uses npm workspaces.

```txt
apps/
  api/      Hono Worker API
  web/      React/Vite frontend
tests/
  api/      API and backend behavior tests
  web/      web unit tests
  e2e/      Playwright E2E tests with the API mocked
  e2e-api/  Playwright E2E tests against the real API and a local D1
infra/
  migrations/ Cloudflare D1 migrations
  scripts/    local infrastructure and docs tooling
  errors.ts   shared structured error definitions
contracts/  zod schemas and inferred types of the API wire shapes (web imports types only)
domain/     shared pure measurement rules (limits, notes, derived values, week range, summary and comparison)
```

The root package owns shared scripts for installation, typechecking, tests, D1 commands, and deployment entry points.

## Frontend

### Stack

- React
- Vite
- TypeScript
- react-router (declarative mode)
- Phosphor icons
- Tailwind CSS 4 and shadcn/ui on Radix primitives (`0051-adopt-tailwind-and-shadcn-ui-design-system.md`)
- PWA basics

### Responsibilities

- Render the authenticated app.
- Route between the Home, History, Trends and Settings screens behind a bottom tab bar, plus a Entry route without the bar.
- Show the weekly summary on Home and the measurement history on History as weekly cards, paged by week (`GET /api/history/weeks`).
- Apply the light, dark or system theme before first paint, from the preference stored in the browser.
- Call API endpoints.
- Handle CSV import/export UI.
- Keep the UX mobile-first.
- Show every user-visible string from a language catalog ([ADR 0056](../decisions/0056-english-base-language-with-pt-br-and-es-translations.md)): one flat JSON file per language in `apps/web/src/locales` (`en`, `pt-BR`, `es`), with English as source and fallback, read through `t()` from `LanguageProvider`. The active language is the account's (`users.language`, set in Settings) once signed in; before that it is the stored choice, then `navigator.language` by prefix, then `en`. Numbers, dates and the day picker format through `Intl` for that language, and API errors are shown from the catalog by their `code`. `npm run check-i18n` keeps the catalogs in step.
- Register the push-only service worker (`apps/web/public/service-worker.js`: no `fetch` handler or caching, a new version activates at once, and a push also badges the app icon; Home clears the badge and closes the reminder notification once today is logged) and manage this device's reminder subscription from Settings ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md)).

### UI Structure

Routes, handled client-side by `react-router`:

```txt
/                          Home (tab)
/history                   History (tab)
/trends                    Trends (tab)
/settings                  Settings (tab; theme, reminder, visible record fields, CSV export/import, AI agents, logout)
/entry?date=YYYY-MM-DD     Entry, outside the tab layout, no bar
/privacy                   privacy policy, public: renders signed in or not
```

The tab screens share a full-height flex layout: a scrolling content area above a bottom tab bar that sits in the layout flow (not fixed), with a central button that opens `/entry` for today (`0033-use-bottom-navigation.md`, [UI direction](../product/ui-direction.md)). Unauthenticated visits show the login screen without the bar, except `/privacy`, which the login screen links to and Google's consent screen requires as a public page; unknown paths show the not-found screen. The Entry route is a full-screen form outside the tab layout: a sticky header with the date bar, a form that scrolls with the document (so iOS scrolls focused fields natively) and a fixed footer that is hidden while the iOS keyboard is open (detected from the visual viewport height). Numeric fields use a right-to-left digit mask, and validation limits, notes normalization and derived values come from `domain/measurement.ts` at the repo root, so the web form and the API share them. Tab switches and opening or closing `/entry` replace the history entry (decided in the tab navigation hook) because the iOS edge swipe follows history; Cancel returns to the origin path kept in location state. Server data goes through TanStack Query (one client created at app entry, hierarchical keys in the `api/` layer), so screens show cached data while refetching and Entry prefetches the adjacent days; see `0037-use-tanstack-query-for-server-state.md`. Where web source lives and how it is named and imported is decided in [ADR 0059](../decisions/0059-web-source-layout-and-conventions.md).

Deep links rely on the Worker's static assets serving `index.html` for unknown paths outside `run_worker_first` (`not_found_handling = "single-page-application"` in `apps/api/wrangler.toml`).

Colors are CSS custom properties in the tokens stylesheet, which is also the Tailwind `@theme` source (ADR 0051). The theme preference (`system`, `light` or `dark`) is stored in `localStorage` and applied as `data-theme` on `<html>` by an inline script in `apps/web/index.html`, with a theme module that reads and writes it. `system` leaves `data-theme` unset so the `prefers-color-scheme` media query decides. The font is Manrope, bundled through `@fontsource-variable/manrope`.

## Backend

### Stack

- Hono
- TypeScript
- Cloudflare Workers

### Responsibilities

- Authentication endpoints.
- Measurement CRUD endpoints.
- Weekly dashboard endpoint.
- CSV import/export endpoints.
- Validation.
- Derived metric calculations.
- Data access through repository/service layers.
- The daily logging reminder: push subscription routes and a scheduled job that sends it.

### Source Layout

The API is organized by feature: each feature owns its routes and services, repositories hold all D1 access, and a small set of HTTP helpers covers request validation, the session and API-token guards, the user's height and time zone, and secret hashing. Request and response schemas, pure domain rules and the error classes are shared with the web app from the repo root. The conventions lint and tests do not enforce are in [`apps/api/AGENTS.md`](../../apps/api/AGENTS.md).

Public routes are the auth flow, the health check and the import-format page. The collector route sits behind the personal-API-token guard, which accepts only a token in `Authorization: Bearer` and resolves it to its owner (ADR 0047); `/mcp` is guarded the same way for every method and builds one MCP server per request for that user (ADR 0048). Every other feature router is mounted under its own `/api/<prefix>` behind the session guard, which resolves the request's user and gives handlers that user's repositories. A new data router gets the guard by being added to the mount list, and unknown `/api/*` paths still answer 404 rather than 401.

### Daily Reminder

A `* * * * *` Cron Trigger in `[env.production]` only (preview sends nothing) calls the Worker's `scheduled` handler every minute, which runs the daily reminder job ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md)). One query reads every user with a reminder time and at least one push subscription. A user is due when `now` falls in their reminder-time minute on their local clock (the user's stored time zone, else `America/Sao_Paulo`), and is skipped when a measurement already exists for their local date. Each device then gets one Web Push from the WebCrypto sender (RFC 8291 encryption, RFC 8292 VAPID). A 404 or 410 from the push service deletes that subscription; any other failure is logged with a `daily-reminder` job tag and not retried, and never stops the other users. A local time the zone skips on its spring-forward day has no reminder that day, and one it repeats on the fall-back day sends twice, which the notification's fixed `tag` collapses on the device.

## Database

Cloudflare D1 today, with a planned later migration to serverless Postgres. The app avoids spreading database-specific logic across handlers. SQL and persistence details should be isolated behind repositories, which query D1 through Drizzle ORM from one schema, with migrations generated from it, and the conventions are in [`apps/api/AGENTS.md`](../../apps/api/AGENTS.md#database) ([ADR 0060](../decisions/0060-drizzle-for-d1-queries-and-generated-migrations.md)).

## Suggested Layers

```txt
api routes
  ↓
use cases / services
  ↓
repositories
  ↓
D1
```

### Routes

Handle HTTP concerns:

- request parsing;
- response formatting;
- auth guard;
- status codes.

### Services / Use Cases

Handle product behavior:

- create or update measurement by date;
- calculate weekly summaries;
- import CSV;
- export CSV.

### Repositories

Handle persistence:

- SQL queries;
- D1 bindings;
- database row mapping.

## Authentication

Accounts sign in with GitHub or Google OAuth; the full decision is `0044-multi-user-accounts-with-oauth-sign-in.md`.

- The sign-in flow runs the authorization code flow with PKCE through `oauth4webapi` for each provider. `GET /api/auth/<provider>` keeps `state` and `code_verifier` in a short-lived cookie scoped to that path and redirects to the provider; the callback validates them, exchanges the code, reads the profile, and creates or refreshes the user and its identity in `users` and `user_identities`. GitHub's profile comes from `/user` and `/user/emails`, Google's from the ID token.
- `GET /api/auth/<provider>` and `POST /api/auth/dev-login` take the device's `language`; a new account is created with it (`en` when absent or unknown) and an existing one keeps its own. The OAuth flow cookie carries it to the callback.
- A new identity is linked to the user that already has an identity with the same verified email; otherwise a user is created.
- The callback sets the session cookie on a 200 page that redirects to `/` client-side, because WebKit drops a `Set-Cookie` on a redirect that ends a cross-site chain. Failures redirect to `/?error=<code>` without a session.
- Sessions live in D1: the `bodylog_session` cookie holds a random id, the `sessions` table stores its SHA-256, and the session guard resolves it to the user, renewing it in its last week and deleting it once expired. Each new sign-in sweeps expired rows.
- Every query on user data goes through a repository built for one user id, which filters each statement by it.
- `POST /api/auth/dev-login` signs in as a local seed user only when `DEV_LOGIN_ENABLED="true"` (set only in `.env.development`).
- `POST /api/test/session` exists only in the e2e Worker entry of the local-only `[env.e2e]`; preview and production bundle the main entry, which never imports it.

## Deployment

The whole app deploys to Cloudflare.

- One Worker serves the API under `/api/*`, the public `/import-format.md` page and `/mcp` (all in `run_worker_first`) and the built web app through Workers Static Assets, on one origin (`0040-serve-the-web-app-from-the-api-worker.md`).
- Production also has the minutely Cron Trigger above.
- One Wrangler config covers every environment; the deployed environments are `[env.preview]` (every merge to `main`) and `[env.production]` (each published release, `0041-release-gated-production-deploys-with-a-preview-environment.md`). The runbook is [Deploying](../operations/deploying.md).

## Non-Goals

The architecture does not need to support:

- Vercel deployment;
- data sharing between accounts;
- roles or admin authorization;
- native mobile deployment;
- desktop-optimized dashboards;
- advanced analytics pipelines.

## Key Risks

### D1 to Postgres Migration

D1 suits the app on Cloudflare, but a migration to serverless Postgres is planned.

Mitigation:

- isolate data access;
- keep domain types independent from D1-specific types;
- version migrations;
- avoid D1-specific behavior outside repositories.

### CSV Import Compatibility

The current spreadsheet export format may not match the canonical CSV format.

Mitigation:

- start with a canonical CSV format;
- validate rows clearly;
- add mapping only after seeing real CSV exports.

### Sign-up Abuse

Sign-up is open to any GitHub or Google account, with no rate limit. Every account starts empty and sees only its own rows, so abuse costs storage, not privacy.

## Cross-Cutting Concerns

Standing guidance for implementation, reviews and future ADRs; a concrete decision made from one of these becomes an ADR under [decisions](../decisions/README.md).

### Dependency Boundaries

BodyLog intentionally uses React, Vite, Hono, Cloudflare Workers, and Cloudflare D1.

The project should not abstract every selected tool just to remain theoretically portable. The priority is delivery with a small, understandable implementation.

However, product and domain behavior should not be tightly coupled to infrastructure details when a future migration is already plausible.

Guidelines:

- Keep HTTP concerns in routes and middleware.
- Keep product behavior in services or use cases.
- Keep SQL, D1 bindings, and row mapping inside repositories.
- Keep domain types independent from D1-specific types.
- Isolate authentication/session mechanics behind small helpers instead of spreading cookie and secret handling across routes.
- Introduce provider-style abstractions only when there is a concrete boundary to protect, such as persistence, sessions, or deployment-specific integrations.

### Security and Privacy

BodyLog stores personal body metrics for several accounts, so every data path is scoped to the signed-in user.

Guidelines:

- Store OAuth client secrets and deployment credentials only in environment variables or Cloudflare secrets.
- Protect all data routes with authentication.
- Use secure session handling appropriate for Cloudflare Workers.
- Avoid logging OAuth codes or tokens, session ids, CSV contents, or measurement values.
- Treat CSV import/export as sensitive data movement.
- Do not commit real personal data, exported CSV backups, secrets, or production database files.
- Avoid health interpretation, diagnosis, recommendations, or motivational value judgments.
- Scope every new query on user data to the session's user, and cover it in the user-isolation tests ([API conventions](../../apps/api/AGENTS.md#rules-no-check-enforces)).

### Data Correctness

The app replaces a spreadsheet workflow, so trust depends on correct calculations and predictable data handling.

Guidelines:

- Store at most one measurement per date.
- Treat `YYYY-MM-DD` dates consistently across API, database, and CSV.
- Display and accept dates in the UI as `DD/MM/YYYY` for `pt-BR`.
- Keep week calculations aligned with Monday-start weeks.
- Compare partial current week against the previous full week.
- Display percentage metric changes in percentage points.
- Treat a weekly change as stable when it rounds to zero at the displayed precision, decided in the UI.
- Ignore missing optional values when calculating averages for that metric.
- Keep derived calculations covered by focused automated tests.
- Document assumptions when date, rounding, tolerance, or import behavior is ambiguous but not blocking.

### Data Ownership and Recovery

The user should be able to keep and move their data without depending on the application forever.

Guidelines:

- Preserve CSV export as the primary backup path.
- Keep the documented CSV format stable unless a migration note is added.
- Validate CSV import clearly and avoid silent data loss.
- Upsert imported records by date.
- Version database migrations.
- Keep future D1-to-Postgres migration awareness in repository and migration design.

### Scope Discipline

BodyLog is a personal body metrics tracker, not a generic fitness platform.

Guidelines:

- Prefer small, explicit implementation over broad frameworks or speculative architecture.
- Offline use is intended (`0029-include-offline-first-logging-in-v2.md`) and pending #157; the app does not support it yet.
- Do not add charts outside the Trends screen (`0030-allow-charts-in-trends.md`), Google Sheets integration, recommendations, or health interpretation unless scope changes explicitly.
- Goals are the user's own (`0054-weight-goal-with-optional-secondary-targets.md`): variations take goal-relative color only for metrics with a target of an active goal and stay neutral otherwise (`0031-use-neutral-variation-color.md`).
- Keep future ideas in [future ideas](../product/future-ideas.md), not in executable work.
- Let automated tests scale with the risk of the behavior being implemented.

### Mobile Usability

The primary usage context is fast daily logging from a smartphone.

Guidelines:

- Keep forms short and easy to complete.
- Make weight the only required body metric.
- Load an existing record when its date is selected.
- Make missing optional values clear without blocking the workflow.
- Favor readable cards and tables; charts are limited to the Trends screen (`0030-allow-charts-in-trends.md`).
- Use separate screens behind a bottom tab bar as the authenticated app surface (`0033-use-bottom-navigation.md`).
- Open measurement creation/editing in a full-screen Entry route.
- Validate mobile usability before considering desktop-specific polish.

### Operational Safety

The app should remain easy to deploy and maintain as a personal project.

Guidelines:

- Keep deployment Cloudflare-only.
- Run automated checks before deployment.
- Document required secrets without committing their values.
- Keep deployment and environment assumptions current in technical docs.
- Avoid operational complexity that does not directly support delivery.
