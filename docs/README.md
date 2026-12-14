# Documentation

Pick the page that matches what you're doing.

## Understand

- **[Product](product.md)**: why BodyLog exists, who it is for, how it behaves, what it deliberately doesn't do and how it keeps running.
- **[UI direction](product/ui-direction.md)**: how each screen looks and behaves, with the approved [prototype](product/prototype/mobile-redesign.html) as the visual reference.
- **[Architecture](architecture/overview.md)**: how the app works end to end and why: constraints, stack, components, the main paths, trade-offs, limits, security and recovery.
  - **[Auth and sessions](architecture/auth-and-sessions.md)**: GitHub and Google sign-in, server-side sessions and account isolation.
  - **[The client](architecture/client.md)**: the PWA, routing, server state, languages and the service worker.
  - **[Daily reminder](architecture/daily-reminder.md)**: the scheduled job and the Web Push path.
  - **[Agent access](architecture/agent-access.md)**: personal tokens, the collector route and the MCP server.
  - **[Delivery](architecture/delivery.md)**: checks, preview and production deploys, migrations and backups.
  - **[How the project is run](architecture/project-process.md)**: issues, reviews, releases and coding agents.

## Do

- **[Run locally](guides/run-locally.md)**: installing, preparing the local database, starting the app and running the checks.

## Operate

- **[Deploying](operations/deploying.md)**: how a merge reaches preview and a release reaches production, cutting a release, undoing a migration, or deploying by hand.
- **[Environment setup](operations/environment-setup.md)**: what a Cloudflare environment is made of: Worker, D1, Wrangler config, non-secret vars, CI credentials.
- **[Secrets](operations/secrets.md)**: the GitHub OAuth App and its credentials per environment, and where local placeholders live.
- **[Backup and restore](operations/backup-and-restore.md)**: the daily encrypted D1 export to Backblaze B2, restoring from it or from Time Travel, and rehearsing a restore.

## Look Up

- **[API contract](reference/api-contract.md)**: the HTTP surface: auth rules, error shape and an endpoint table pointing to each route's contracts.
- **[Database](reference/database.md)**: the D1 tables, how they relate, their unique keys and the session lifecycle.
- **[Measurements](reference/measurements.md)**: the measurement fields and limits, the derived values, the weekly average and comparison rules, and the CSV format.
- **[Glossary](../GLOSSARY.md)**: the domain terms, grouped as accounts, reminders, goals, screens, measurements, weeks and changes.
- **[Changelog](../CHANGELOG.md)**: what each release added, changed and fixed, in user terms.
- **[Project history](history.md)**: how the app got to its current shape: the spreadsheet replacement and the mobile redesign.

## Record

- **[Architecture decisions](decisions/README.md)**: the reasoning behind each decision, one ADR per decision; some are superseded by later ones.

Executable work is tracked as GitHub issues. Agent and contributor conventions live in [`AGENTS.md`](../AGENTS.md), the API's in [`apps/api/AGENTS.md`](../apps/api/AGENTS.md) and, wherever a check can hold them, in lint rules, tests and hooks.
