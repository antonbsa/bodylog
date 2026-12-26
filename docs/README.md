# Documentation

The [case study](case-study.md) covers Weekilo on one page; every page below goes deeper on one part of it. Pick the one that matches what you're doing.

## Understand

- **[Case study](case-study.md)**: the whole project in ten minutes; start here to judge it as a whole.
- **[Product](product.md)**: why Weekilo exists, who it is for, how it behaves, what it deliberately doesn't do and how it keeps running.
- **[UI direction](product/ui-direction.md)**: how each screen looks and behaves, with the approved [prototype](product/prototype/mobile-redesign.html) as the visual reference, and the [desktop prototype](product/prototype/desktop.html) for the wide-screen layout still to be built.
- **[Design system](product/design-system.md)**: which component to use for each case and which gap goes between which blocks.
- **[Architecture](architecture/overview.md)**: how the app works end to end and why: constraints, stack, components, the main paths, trade-offs, limits, security and recovery.
  - **[Auth and sessions](architecture/auth-and-sessions.md)**: GitHub and Google sign-in, server-side sessions and account isolation.
  - **[The client](architecture/client.md)**: the PWA, routing, server state, languages and the service worker.
  - **[Daily reminder](architecture/daily-reminder.md)**: the scheduled job and the Web Push path.
  - **[Water reminder](architecture/water-reminder.md)**: the water checks, how logs move them and when one notifies.
  - **[Weekly summary](architecture/weekly-summary.md)**: the Sunday notification on the goal and how its text is chosen.
  - **[Agent access](architecture/agent-access.md)**: personal tokens, the collector route and the MCP server.
  - **[Delivery](architecture/delivery.md)**: checks, preview and production deploys, migrations and backups.
  - **[How the project is run](architecture/project-process.md)**: issues, reviews, releases and coding agents.

## Do

- **[Run locally](guides/run-locally.md)**: installing, preparing the local database and starting the app.
- **[Run the checks](guides/run-the-checks.md)**: typechecking, linting and the unit and end-to-end tests.
- **[Seed and reset local data](guides/seed-and-reset-local-data.md)**: reseeding, wiping and querying the local database.
- **[Sign in with GitHub or Google locally](guides/sign-in-with-oauth-locally.md)**: registering a local OAuth app to try the real sign-in.
- **[Test the reminders locally](guides/test-the-daily-reminder-locally.md)**: subscribing a browser and firing the scheduled jobs.
- **[Try the MCP server](guides/try-the-mcp-server.md)**: connecting an MCP client to the local server with a personal token.
- **[See loading states](guides/see-loading-states.md)**: delaying API calls so spinners and skeletons show.

## Operate

- **[Incident](operations/incident.md)**: the fastest way to stop the damage in production (roll back a release, disable the cron, restore the database), then where to look.
- **[Cut a release](operations/cut-a-release.md)**: tagging, writing the changelog and publishing, which deploys production.
- **[Undo a bad migration](operations/undo-a-bad-migration.md)**: rolling the database back to the bookmark recorded before the release.
- **[Deploy manually](operations/deploy-manually.md)**: deploying a Worker from a shell, and checking the configuration with a dry run.
- **[Apply a migration](operations/apply-a-migration.md)**: applying pending migrations to a deployed database by hand.
- **[Set up preview](operations/set-up-preview.md)**: the preview database, Worker and repository credentials.
- **[Set an environment's secrets](operations/set-secrets.md)**: the OAuth apps, the VAPID pair and the Worker secrets of an environment.
- **[Set up the off-site backup](operations/set-up-backups.md)**: the encryption key, the Backblaze bucket and the workflow's credentials.
- **[Restore to a point in time](operations/restore-to-a-point-in-time.md)**: undoing a bad write with D1 Time Travel.
- **[Restore from the off-site dump](operations/restore-from-the-off-site-dump.md)**: rebuilding the database from the encrypted export.
- **[Rehearse a restore](operations/rehearse-a-restore.md)**: proving the latest dump restores, into preview.

## Look Up

- **[Configuration](reference/configuration.md)**: every environment variable and secret, per environment, and the runbook that sets it.
- **[API contract](reference/api-contract.md)**: the HTTP surface: auth rules, error shape and an endpoint table pointing to each route's contracts.
- **[Database](reference/database.md)**: the D1 tables, how they relate, their unique keys and the session lifecycle.
- **[Measurements](reference/measurements.md)**: the measurement fields and limits, the derived values, the weekly average and comparison rules, and the CSV format.
- **[Glossary](../GLOSSARY.md)**: the domain terms, grouped as accounts, reminders, goals, screens, measurements, weeks and changes.
- **[Changelog](../CHANGELOG.md)**: what each release added, changed and fixed, in user terms.
- **[Project history](history.md)**: how the app got to its current shape: the spreadsheet replacement and the mobile redesign.

## Record

- **[Architecture decisions](decisions/README.md)**: the reasoning behind each decision, one ADR per decision; some are superseded by later ones.

Executable work is tracked as GitHub issues. Agent and contributor conventions live in [`AGENTS.md`](../AGENTS.md), the API's in [`apps/api/AGENTS.md`](../apps/api/AGENTS.md) and, wherever a check can hold them, in lint rules, tests and hooks.
