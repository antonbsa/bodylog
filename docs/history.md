# Project History

What each stage of Weekilo, called BodyLog until 2026-12, set out to do and what it delivered, in order. For how the system works now see the [architecture overview](architecture/overview.md) and the [product page](product.md); release-by-release changes are in the [changelog](../CHANGELOG.md), and the reasoning behind each change is in the [decisions](decisions/README.md).

## Replacing the Spreadsheet

**Goal.** Replace the spreadsheet the owner used for daily bioimpedance records with a mobile-first app that logs a measurement faster and shows weekly progress, kept to the smallest useful scope (V1). Work began on 2026-05-24.

**What was built.**

- The measurement form for one record per date, with only weight required, and the history list with deletion behind a confirmation.
- Derived values and the weekly dashboard comparing the partial current week to the previous full week, with Monday as the first day.
- CSV import and export.
- Single-password sign-in protecting every route.
- A basic installable PWA.
- Deployment to Cloudflare Pages plus a separate API Worker on D1, with CI checks.

**Notable decisions.**

- Lightweight spec-driven development ([0001](decisions/0001-use-lightweight-sdd.md)) with executable tasks as markdown files ([0021](decisions/0021-use-markdown-tasks-under-specs.md)).
- Mobile first, desktop deferred ([0002](decisions/0002-design-v1-mobile-first.md), [0003](decisions/0003-defer-desktop-optimized-dashboard.md)); Google Sheets integration left out ([0004](decisions/0004-exclude-google-sheets-integration-v1.md)).
- One record per date ([0007](decisions/0007-enforce-one-record-per-date.md)), Monday week start ([0010](decisions/0010-use-monday-week-start.md)), and variations never judged good or bad ([0012](decisions/0012-use-neutral-variation-interpretation.md)).
- TypeScript, Hono and Cloudflare D1 ([0013](decisions/0013-use-typescript-everywhere.md), [0014](decisions/0014-use-hono-api-framework.md), [0016](decisions/0016-use-cloudflare-d1-v1.md)) in npm workspaces ([0023](decisions/0023-use-npm-workspaces-project-structure.md)), deployed on Cloudflare only ([0015](decisions/0015-use-cloudflare-only-deployment-v1.md), [0019](decisions/0019-use-cloudflare-pages-and-separate-worker.md)).

**What changed afterwards.** Task files gave way to GitHub issues ([0036](decisions/0036-track-tasks-only-as-github-issues.md)) and the specs stopped matching the code. Pages plus a separate Worker became one Worker ([0040](decisions/0040-serve-the-web-app-from-the-api-worker.md)). The single password became accounts ([0044](decisions/0044-multi-user-accounts-with-oauth-sign-in.md)). The fixed height and time zone became per-account settings ([0046](decisions/0046-per-user-height-and-device-time-zone.md)). CSV import changed to match columns by name ([0043](decisions/0043-import-csv-by-column-name-with-validated-preview.md)). The UI direction was revised by the redesign below, and Radix by a new design system ([0051](decisions/0051-adopt-tailwind-and-shadcn-ui-design-system.md)).

Original files: [`specs/v1` at v0.5.0](https://github.com/antonbsa/weekilo/tree/v0.5.0/specs/v1).

## Polishing the Foundation

**Goal.** Tidy the V1 internals and finish the small gaps V1 left, before adding features (V2).

**What was built.**

- The backend rebuilt around a domain model, structured error handling, and status, health and not-found pages.
- Fresh data on every PWA open, a 30-record history window and a reusable confirmation dialog.
- The infra scripts moved into their own folder.

**Notable decisions.** Offline-first logging was planned for this stage ([0029](decisions/0029-include-offline-first-logging-v2.md)); the serverless Postgres move stayed a plan ([0017](decisions/0017-plan-serverless-postgres-migration-v2.md)).

**What changed afterwards.** Three planned tasks were overtaken by the mobile redesign: the design-system pass, the form polish and the toasts. Offline-first logging was never built and is now tracked in [#157](https://github.com/antonbsa/weekilo/issues/157), which keeps the task's scope.

Original files: [`specs/v2` at v0.5.0](https://github.com/antonbsa/weekilo/tree/v0.5.0/specs/v2).

## Mobile Redesign

**Goal.** Make registration, the core of the app, fast, practical and accessible on an installed iPhone PWA, with a minimal look and no judgment of changes. It was agreed on 2026-11-11 and shipped on 2026-11-15 as parent issue [#23](https://github.com/antonbsa/weekilo/issues/23) with sub-issues #24–#30.

**What was built.**

- A bottom tab bar (Home, History, Trends, Settings) with a central add button, and Entry as a full-screen route with a calendar bottom sheet.
- Light, dark and system themes, and one neutral tone for every variation.
- New optional fields: waist, sleep, disposition and notes.
- A 7-day weekly target with real day dots instead of a reliability label.
- One line chart at a time on Trends.

**Notable decisions.**

- Navigation and look: [0033](decisions/0033-use-bottom-navigation.md), [0034](decisions/0034-support-light-dark-and-system-themes.md), [0031](decisions/0031-use-neutral-variation-color.md), [0038](decisions/0038-use-react-day-picker-for-registration-calendar.md).
- Data and behavior: [0032](decisions/0032-add-waist-sleep-disposition-and-notes-fields.md), [0035](decisions/0035-use-seven-day-weekly-target.md), [0030](decisions/0030-allow-charts-in-trends.md) (reversing the "no charts" rule).
- Implementation: [0037](decisions/0037-use-tanstack-query-for-server-state.md) (server state through TanStack Query) and [0039](decisions/0039-compute-weekly-variation-in-the-ui.md) (weekly variation computed in the UI).
- Process: an interactive prototype tested on the phone before any code, and tasks tracked only as issues ([0036](decisions/0036-track-tasks-only-as-github-issues.md)), each validated by a screenshot against the prototype.

**What changed afterwards.** The first redesign attempt stalled because its design system had no real brief and was built from tokens outward; the second started from the daily ritual and a written brief. The look was rebuilt on Tailwind and shadcn/ui ([0051](decisions/0051-adopt-tailwind-and-shadcn-ui-design-system.md)), and the screens and routes were renamed to English. The prototype is kept as [`product/prototype/mobile-redesign.html`](product/prototype/mobile-redesign.html) and the direction as [UI direction](product/ui-direction.md).

Original files: none; the brief became the issues above and the prototype is still in the repository.

## Single-Worker Delivery

**Goal.** Align delivery and the repository workflow with `antonbsa/twitch-radar`, so a release is a deliberate, tested step. Parent issue [#32](https://github.com/antonbsa/weekilo/issues/32), closed on 2026-11-22.

**What was built.**

- The API Worker serving the web app, replacing the separate Pages project.
- CI split into reusable workflows, with pre-commit and commit-msg hooks.
- Nested `AGENTS.md` files with guard hooks.
- Docs organized by reader moment.
- A preview environment with release-gated production deploys, and a daily encrypted D1 backup to Backblaze B2.

**Notable decisions.** [0040](decisions/0040-serve-the-web-app-from-the-api-worker.md), [0041](decisions/0041-release-gated-production-deploys-with-a-preview-environment.md) and [0042](decisions/0042-scheduled-encrypted-d1-exports-to-backblaze-b2.md).

**What changed afterwards.** Releases gained a changelog that feeds the release notes ([0062](decisions/0062-keep-a-changelog-file-and-use-it-for-release-notes.md)), and the accounts stage amended the deploy checks ([0044](decisions/0044-multi-user-accounts-with-oauth-sign-in.md)).

Original files: none; the work is tracked in the issue above.

## Multi-User Accounts

**Goal.** Let more than the owner use the app, each with their own data, and open the first programmatic ways to bring data in. Released as 0.2.0 on 2026-11-22.

**What was built.**

- Sign-in with GitHub or Google, with accounts sharing a verified email linked.
- Height and time zone per account.
- Named personal API tokens in Settings and a read-only collector endpoint they authorize.
- CSV import matching columns by name, with a validated preview before saving.
- Timestamp-prefixed D1 migrations.

**Notable decisions.** [0044](decisions/0044-multi-user-accounts-with-oauth-sign-in.md), [0046](decisions/0046-per-user-height-and-device-time-zone.md), [0047](decisions/0047-read-only-collector-endpoint-authorized-by-personal-tokens.md), [0043](decisions/0043-import-csv-by-column-name-with-validated-preview.md) and [0045](decisions/0045-timestamp-prefixed-d1-migrations.md).

**What changed afterwards.** The "one record per date" rule now holds per account. An empty CSV cell keeps the stored value instead of clearing it ([0049](decisions/0049-empty-csv-cell-keeps-the-stored-value.md)), and migrations are generated from the schema by Drizzle ([0060](decisions/0060-drizzle-for-d1-queries-and-generated-migrations.md)).

Original files: none; the work is tracked in [#64](https://github.com/antonbsa/weekilo/issues/64).

## Agent Access

**Goal.** Let an AI agent read the user's data and help turn old records into an importable CSV. Released as 0.3.0 on 2026-11-30 (its production deploy failed at startup, so it shipped with 0.3.1).

**What was built.**

- A read-only MCP server authorized by a personal API token, with a connection guide in Settings.
- A public page describing the import format and ready-made agent instructions that Settings can copy.
- A simple and a detailed History view, a metric picker on Trends with fat and muscle in kg or %, and loading skeletons and button spinners.

**Notable decisions.** [0048](decisions/0048-read-only-mcp-server-authorized-by-personal-tokens.md) and [0049](decisions/0049-empty-csv-cell-keeps-the-stored-value.md).

**What changed afterwards.** The MCP tools gained goals in 0.4.0 and their text moved to English with the base-language change below ([0056](decisions/0056-english-base-language-with-pt-br-and-es-translations.md)).

Original files: none; the work is tracked in [#79](https://github.com/antonbsa/weekilo/issues/79).

## Design System, Goals and Reminders

**Goal.** Give the app one visual system, let the user record more about each day, and nudge them to log. Released as 0.4.0 on 2026-12-08.

**What was built.**

- One scale and shared components on Tailwind and shadcn/ui, applied to every screen.
- Optional fields that each account can hide, and body-state fields: energy, alcohol, off-protocol weigh-ins, sick days and pain.
- A weight goal with optional body fat, muscle and waist targets, a 7-day overview with goal progress, and the goal line on Trends.
- A daily logging reminder by Web Push, with an app icon badge.

**Notable decisions.** [0051](decisions/0051-adopt-tailwind-and-shadcn-ui-design-system.md), [0052](decisions/0052-hideable-optional-measurement-fields.md), [0053](decisions/0053-body-state-measurement-fields.md), [0054](decisions/0054-weight-goal-with-optional-secondary-targets.md) and [0050](decisions/0050-daily-logging-reminder-via-web-push.md).

**What changed afterwards.** Pain became one value per joint ([0058](decisions/0058-joint-pain-per-joint.md)). The goal evolved the neutral-variation rule: chips turn green or amber against the active goal, not against the previous week.

Original files: none; the work is tracked in [#113](https://github.com/antonbsa/weekilo/issues/113), [#120](https://github.com/antonbsa/weekilo/issues/120), [#123](https://github.com/antonbsa/weekilo/issues/123) and [#112](https://github.com/antonbsa/weekilo/issues/112).

## Code Foundations

**Goal.** Make the code easier to change safely before the next features. Released as 0.5.0 on 2026-12-13.

**What was built.**

- A web source layout by route with path aliases, per-resource query and mutation hooks, and a session module with an auth gate.
- Zod contracts for every API request and response, with one measurement shape shared by the API and the web.
- Drizzle for D1 queries and generated migrations.
- Deeper domain modules for week boundaries, goal progress and trends, and a metric catalog.
- Expired sessions return to the login screen, and unexpected API errors are logged with their cause.

**Notable decisions.** [0059](decisions/0059-web-source-layout-and-conventions.md), [0060](decisions/0060-drizzle-for-d1-queries-and-generated-migrations.md) and [0061](decisions/0061-web-route-folder-layout.md).

**What changed afterwards.** Nothing yet; this is the current structure.

Original files: none; the work is tracked in [#160](https://github.com/antonbsa/weekilo/issues/160) and the issues from #161 to #198.

## Units and Languages

**Goal.** Make the app usable in the user's language and measurement units. In progress and unreleased as of 2026-12.

**What was built.**

- An i18n catalog with English as the base language and pt-BR and es translations, a language preference per account, and a check that keeps the catalogs in step.
- Per-account weight in kg or lb and lengths in cm or inches, converted in the domain.
- Web routes and screen names in English, stable API error codes translated in the web, and CSV import accepting Spanish headers.

**Notable decisions.** [0056](decisions/0056-english-base-language-with-pt-br-and-es-translations.md) and [0057](decisions/0057-per-account-weight-and-length-units.md).

**What changed afterwards.** Nothing yet.

Original files: none; the work is tracked in [#131](https://github.com/antonbsa/weekilo/issues/131).

## Documentation Standard

**Goal.** Bring the human docs to the shape of the documentation standard and drop plans that no longer match the code. In progress as of 2026-12; tracked in [#224](https://github.com/antonbsa/weekilo/issues/224).

**What was built.**

- The product page, the architecture overview with one page per subsystem, and this history.
- A changelog covering every published release.
- The V1 and V2 spec and task files removed, as its tasks moved to issues and its plans no longer matched the code.

**Notable decisions.** [0062](decisions/0062-keep-a-changelog-file-and-use-it-for-release-notes.md).

**What changed afterwards.** Nothing yet.

Original files: none.
