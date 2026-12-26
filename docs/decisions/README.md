# Architecture Decision Records

This directory is the only home for accepted project decisions. Other documents state goals, requirements, behavior or implementation facts, and link here instead of carrying decision rationale or rejected alternatives inline.

## Adding or Changing an ADR

Name the file `NNNN-short-slug.md`, title it `# NNNN — Title`, and start it with YAML frontmatter; the `## Status` prose stays for humans:

```yaml
---
status: Accepted # Proposed | Accepted | Rejected | Superseded
area: web # product | platform | web | delivery | process
supersedes: ["0022"] # relations are optional: supersedes, superseded-by, amends, amended-by
---
```

- The first word of the `## Status` prose must match `status`. A partial change to an earlier decision is an amendment: its status stays `Accepted` and the relation is `amends`/`amended-by`. A fully replaced ADR is `Superseded` with `superseded-by`.
- Every relation is recorded on both files (`supersedes` on one, `superseded-by` on the other).
- Areas: `product` (scope and product rules), `platform` (stack, API and data shape, configuration), `web` (the PWA: UI, navigation, client state), `delivery` (CI, hosting, deploy), `process` (docs, tasks, workflow).
- The index below is generated. After adding an ADR or changing its frontmatter, run `npm run docs:index`; `npm run check-docs` (and CI) fails on invalid frontmatter, a missing inverse relation or a stale index.

## Index

<!-- docs-index:start -->

### Product

- [0002 — Design V1 Mobile-first](0002-design-v1-mobile-first.md) · Accepted
- [0003 — Defer Desktop-optimized Dashboard](0003-defer-desktop-optimized-dashboard.md) · Superseded · superseded by 0074
- [0004 — Exclude Google Sheets Integration from V1](0004-exclude-google-sheets-integration-v1.md) · Accepted
- [0005 — Include CSV Export in V1](0005-include-csv-export-v1.md) · Accepted
- [0006 — Include CSV Import in V1](0006-include-csv-import-v1.md) · Accepted · amended by 0043
- [0007 — Enforce One Record per Date](0007-enforce-one-record-per-date.md) · Accepted · amended by 0044
- [0008 — Use Date Form Create-or-edit Behavior](0008-use-date-form-create-or-edit.md) · Accepted
- [0009 — Require Only Weight in V1](0009-require-only-weight-v1.md) · Accepted
- [0010 — Use Monday Week Start](0010-use-monday-week-start.md) · Accepted
- [0011 — Compare Partial Current Week to Previous Full Week](0011-compare-partial-current-week-to-previous-full-week.md) · Accepted
- [0012 — Avoid Health Interpretation in V1](0012-use-neutral-variation-interpretation.md) · Accepted · amended by 0022, 0031, 0054, 0064
- [0029 — Include Offline-first Logging in V2](0029-include-offline-first-logging-v2.md) · Accepted
- [0032 — Add Waist, Sleep, Disposition and Notes Fields](0032-add-waist-sleep-disposition-and-notes-fields.md) · Accepted
- [0035 — Use Seven-day Weekly Target](0035-use-seven-day-weekly-target.md) · Accepted
- [0043 — Import CSV by Column Name with a Validated Preview](0043-import-csv-by-column-name-with-validated-preview.md) · Accepted · amends 0006 · amended by 0049, 0056
- [0049 — Empty CSV Cell Keeps the Stored Value](0049-empty-csv-cell-keeps-the-stored-value.md) · Accepted · amends 0043
- [0050 — Daily Logging Reminder via Web Push](0050-daily-logging-reminder-via-web-push.md) · Accepted · amends 0046 · amended by 0063, 0064, 0072
- [0052 — Hideable Optional Measurement Fields](0052-hideable-optional-measurement-fields.md) · Accepted
- [0053 — Body-state Measurement Fields](0053-body-state-measurement-fields.md) · Accepted · amended by 0058, 0064, 0073
- [0054 — Weight Goal with Optional Secondary Targets](0054-weight-goal-with-optional-secondary-targets.md) · Accepted · amends 0012, 0030, 0031 · amended by 0064, 0072
- [0057 — Per-account Weight and Length Units](0057-per-account-weight-and-length-units.md) · Accepted
- [0058 — Joint Pain per Joint](0058-joint-pain-per-joint.md) · Accepted · amends 0053 · amended by 0073
- [0063 — Offline-first Logging with a Persisted Cache and an Outbox](0063-offline-first-logging-with-a-persisted-cache-and-an-outbox.md) · Accepted · amends 0050 · amended by 0064
- [0064 — Water Intake with Pace Reminders](0064-water-intake-with-pace-reminders.md) · Accepted · amends 0012, 0050, 0053, 0054, 0063 · amended by 0072
- [0069 — Rename the App to Weekilo](0069-rename-the-app-to-weekilo.md) · Accepted · amended by 0070
- [0070 — Use the Weekilo Name for Internal Identifiers](0070-use-the-weekilo-name-for-internal-identifiers.md) · Accepted · amends 0069
- [0071 — Delete Accounts for Real](0071-delete-accounts-for-real.md) · Accepted
- [0072 — Weekly Goal Summary via Web Push](0072-weekly-goal-summary-via-web-push.md) · Accepted · amends 0050, 0054, 0064
- [0073 — Count Event Metrics in Days](0073-count-event-metrics-in-days.md) · Accepted · amends 0030, 0053, 0058

### Platform

- [0013 — Use TypeScript Everywhere](0013-use-typescript-everywhere.md) · Accepted
- [0014 — Use Hono as the API Framework](0014-use-hono-api-framework.md) · Accepted
- [0016 — Use Cloudflare D1 as the V1 Database](0016-use-cloudflare-d1-v1.md) · Accepted
- [0017 — Plan Serverless Postgres Migration for V2](0017-plan-serverless-postgres-migration-v2.md) · Accepted
- [0023 — Use npm Workspaces Project Structure](0023-use-npm-workspaces-project-structure.md) · Accepted
- [0024 — Use Versioned Height Constant](0024-use-versioned-height-constant.md) · Superseded · superseded by 0025
- [0025 — Use User Height Environment Variable](0025-use-user-height-environment-variable.md) · Superseded · supersedes 0024 · superseded by 0046
- [0027 — Use User Time Zone Environment Variable](0027-use-user-time-zone-environment-variable.md) · Superseded · superseded by 0046
- [0044 — Multi-user Accounts with OAuth Sign-in](0044-multi-user-accounts-with-oauth-sign-in.md) · Accepted · amends 0007, 0041
- [0045 — Timestamp-Prefixed D1 Migrations](0045-timestamp-prefixed-d1-migrations.md) · Accepted · amended by 0060
- [0046 — Per-user Height and Device Time Zone](0046-per-user-height-and-device-time-zone.md) · Accepted · supersedes 0025, 0027 · amended by 0050
- [0047 — Read-only Collector Endpoint Authorized by Personal Tokens](0047-read-only-collector-endpoint-authorized-by-personal-tokens.md) · Accepted · amended by 0048
- [0048 — Read-only MCP Server Authorized by Personal Tokens](0048-read-only-mcp-server-authorized-by-personal-tokens.md) · Accepted · amends 0047 · amended by 0056
- [0060 — Drizzle for D1 Queries and Generated Migrations](0060-drizzle-for-d1-queries-and-generated-migrations.md) · Accepted · amends 0045

### Web

- [0018 — Include Basic PWA in V1](0018-include-basic-pwa-v1.md) · Accepted
- [0022 — Decide V1 UI Direction](0022-decide-v1-ui-direction.md) · Accepted · amends 0012 · amended by 0030, 0033, 0034, 0056
- [0026 — Use Radix UI Components](0026-use-radix-ui-components.md) · Superseded · superseded by 0051
- [0030 — Allow Charts in Trends](0030-allow-charts-in-trends.md) · Accepted · amends 0022 · amended by 0054, 0073, 0074
- [0031 — Use Neutral Variation Color](0031-use-neutral-variation-color.md) · Accepted · amends 0012 · amended by 0054
- [0033 — Use Bottom Navigation](0033-use-bottom-navigation.md) · Accepted · amends 0022 · amended by 0074
- [0034 — Support Light, Dark and System Themes](0034-support-light-dark-and-system-themes.md) · Accepted · amends 0022 · amended by 0051
- [0037 — Use TanStack Query for Server State](0037-use-tanstack-query-for-server-state.md) · Accepted · amended by 0059
- [0038 — Use react-day-picker for the Registration Calendar](0038-use-react-day-picker-for-registration-calendar.md) · Accepted · amended by 0056
- [0039 — Compute Weekly Variation in the UI](0039-compute-weekly-variation-in-the-ui.md) · Accepted
- [0051 — Adopt Tailwind and shadcn/ui as the Design System](0051-adopt-tailwind-and-shadcn-ui-design-system.md) · Accepted · supersedes 0026 · amends 0034 · amended by 0065, 0066, 0075
- [0056 — English Base Language with pt-BR and es Translations](0056-english-base-language-with-pt-br-and-es-translations.md) · Accepted · amends 0022, 0038, 0043, 0048
- [0059 — Organize the Web Source by Route with Shared Conventions](0059-web-source-layout-and-conventions.md) · Accepted · amends 0037 · amended by 0061
- [0061 — Give Every Web Route Folder the Same Layout](0061-web-route-folder-layout.md) · Accepted · amends 0059
- [0065 — Type in Form Sheets, Not Dialogs](0065-type-in-form-sheets-not-dialogs.md) · Accepted · amends 0051 · amended by 0066
- [0066 — Compose Forms with One Inset and Gap Scale](0066-compose-forms-with-one-inset-and-gap-scale.md) · Accepted · amends 0051, 0065
- [0074 — Give Wide Screens Their Own Layout](0074-give-wide-screens-their-own-layout.md) · Accepted · supersedes 0003 · amends 0030, 0033
- [0075 — Highlight the Waist Card When a Week Passes](0075-highlight-the-waist-card-when-a-week-passes.md) · Accepted · amends 0051

### Delivery

- [0015 — Use Cloudflare-only Deployment for V1](0015-use-cloudflare-only-deployment-v1.md) · Accepted
- [0019 — Use Cloudflare Pages and Separate Worker](0019-use-cloudflare-pages-and-separate-worker.md) · Superseded · superseded by 0040
- [0028 — Use Same-Site Custom Domains for PWA Session](0028-use-same-site-custom-domains-for-pwa-session.md) · Superseded · superseded by 0040
- [0040 — Serve the Web App from the API Worker](0040-serve-the-web-app-from-the-api-worker.md) · Accepted · supersedes 0019, 0028
- [0041 — Release-gated Production Deploys with a Preview Environment](0041-release-gated-production-deploys-with-a-preview-environment.md) · Accepted · amended by 0044, 0062, 0067, 0068
- [0042 — Scheduled Encrypted D1 Exports to Backblaze B2](0042-scheduled-encrypted-d1-exports-to-backblaze-b2.md) · Accepted
- [0062 — Keep a Changelog File and Use It for Release Notes](0062-keep-a-changelog-file-and-use-it-for-release-notes.md) · Accepted · amends 0041
- [0067 — Skip Release Checks on Merged Pull Requests](0067-skip-release-checks-on-merged-pull-requests.md) · Superseded · superseded by 0068 · amends 0041
- [0068 — Check Main After Each Merge and Release from Green](0068-check-main-after-each-merge-and-release-from-green.md) · Accepted · supersedes 0067 · amends 0041

### Process

- [0001 — Use Lightweight SDD](0001-use-lightweight-sdd.md) · Superseded · superseded by 0036
- [0020 — Use Backlog Directory for Executable Tasks](0020-use-backlog-directory-for-executable-tasks.md) · Superseded · superseded by 0021
- [0021 — Use Markdown Tasks Under Specs](0021-use-markdown-tasks-under-specs.md) · Superseded · supersedes 0020 · superseded by 0036
- [0036 — Track Tasks Only as GitHub Issues](0036-track-tasks-only-as-github-issues.md) · Accepted · supersedes 0001, 0021

<!-- docs-index:end -->
