# Architecture Overview

How Weekilo works end to end and why. This page is the map; each subsystem has its own page, and every decision links the ADR behind it. For what the product does see [product](../product.md).

## In 30 Seconds

Weekilo is an installable web app, served by one Cloudflare Worker, that stores each account's daily bioimpedance readings in a D1 database and shows how each week compares with the last. The phone-first React app and the HTTP API live behind one origin; accounts sign in with GitHub or Google and every row belongs to one account. Two read-only doors let an AI agent read an account's data with a personal token, a minutely cron job sends the daily logging and water reminders and the weekly goal summary, and a daily encrypted export copies the database off-site.

## Constraints That Shape The Design

- **Free to run.** The app is a personal and portfolio project funded by nobody, so it has to fit the free allowances of its providers ([product](../product.md#cost-to-run)).
- **One maintainer.** A small, understandable implementation beats flexibility; a tool is picked once and used directly instead of being abstracted for portability.
- **Phone first.** Daily logging happens on a phone, installed as an app; screens from 1024px wide get a layout for reading, over the same data and calculations ([ADR 0074](../decisions/0074-give-wide-screens-their-own-layout.md)).
- **Personal health data.** Body measurements belong to one account each and must not leak to another; sign-up is open, so isolation is a design property, not an operating habit.
- **Offline-first logging.** The installed app opens from a precached shell and a persisted query cache, and queues measurement writes in an outbox, and Water logs in an append-only queue, that sync while the app is open ([ADR 0063](../decisions/0063-offline-first-logging-with-a-persisted-cache-and-an-outbox.md), [ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)).
- **A later database move.** The database is expected to move from D1 to serverless Postgres ([ADR 0017](../decisions/0017-plan-serverless-postgres-migration-v2.md)), so SQL stays in one layer.

## Stack

| Piece        | Choice                                                                    | Why                                                                                                                                                                                                                           |
| ------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language     | TypeScript on both sides, in one npm workspace                            | One language and shared rules between the app and the API ([ADR 0013](../decisions/0013-use-typescript-everywhere.md), [ADR 0023](../decisions/0023-use-npm-workspaces-project-structure.md))                                 |
| Client       | React and Vite, installable as a PWA                                      | A mobile-first app that installs on a phone without a store ([ADR 0018](../decisions/0018-include-basic-pwa-v1.md))                                                                                                           |
| UI           | Tailwind CSS and shadcn/ui on Radix                                       | Accessible primitives with tokens owned by the project ([ADR 0051](../decisions/0051-adopt-tailwind-and-shadcn-ui-design-system.md), [ADR 0026](../decisions/0026-use-radix-ui-components.md))                                |
| Server state | TanStack Query                                                            | A shared cache, so screens show cached data while refetching ([ADR 0037](../decisions/0037-use-tanstack-query-for-server-state.md))                                                                                           |
| API          | Hono on Cloudflare Workers                                                | Small, typed and native to the host ([ADR 0014](../decisions/0014-use-hono-api-framework.md))                                                                                                                                 |
| Hosting      | One Worker serving the API and the built app                              | One origin: no CORS and a first-party session cookie ([ADR 0040](../decisions/0040-serve-the-web-app-from-the-api-worker.md))                                                                                                 |
| Database     | Cloudflare D1 through Drizzle                                             | Native to the host; one schema definition generates the migrations ([ADR 0016](../decisions/0016-use-cloudflare-d1-v1.md), [ADR 0060](../decisions/0060-drizzle-for-d1-queries-and-generated-migrations.md))                  |
| Sign-in      | GitHub and Google OAuth, sessions in D1                                   | No passwords to keep, and a logout that really ends a session ([ADR 0044](../decisions/0044-multi-user-accounts-with-oauth-sign-in.md))                                                                                       |
| Reminder     | Web Push from a Cron Trigger                                              | A browser cannot schedule a notification by itself ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md))                                                                                                     |
| Agent access | Read-only collector routes and an MCP server, both behind personal tokens | Chat clients speak MCP, scripts speak JSON ([ADR 0047](../decisions/0047-read-only-collector-endpoint-authorized-by-personal-tokens.md), [ADR 0048](../decisions/0048-read-only-mcp-server-authorized-by-personal-tokens.md)) |
| Backups      | Daily encrypted D1 export to Backblaze B2                                 | A copy outside the provider that holds the database ([ADR 0042](../decisions/0042-scheduled-encrypted-d1-exports-to-backblaze-b2.md))                                                                                         |
| Delivery     | GitHub Actions: preview on merge, production on release                   | A merge never changes production by itself ([ADR 0041](../decisions/0041-release-gated-production-deploys-with-a-preview-environment.md))                                                                                     |
| Languages    | English source with pt-BR and es catalogs                                 | Per-account interface language ([ADR 0056](../decisions/0056-english-base-language-with-pt-br-and-es-translations.md))                                                                                                        |

## Components

```mermaid
flowchart LR
    user([User on a phone])
    agent([AI agent or script])
    push([Browser push services])
    idp([GitHub and Google])

    subgraph worker[Cloudflare Worker]
        app[Static web app]
        api[HTTP API]
        mcp[MCP server]
        cron[Scheduled reminder job]
    end

    d1[(D1 database)]
    b2[(Backblaze B2 bucket)]
    ci[GitHub Actions]

    user -->|loads the app| app
    user -->|session cookie| api
    user -->|sign-in| idp
    api -->|OAuth code exchange| idp
    agent -->|personal token| api
    agent -->|personal token| mcp
    api --> d1
    mcp --> d1
    cron --> d1
    cron -->|Web Push| push
    push -->|notification| user
    ci -->|daily export, encrypted| b2
    ci -->|reads| d1
    ci -->|deploys| worker
```

The Worker is one deployable that plays four roles: it serves the built client, answers the HTTP API, answers MCP requests and runs the scheduled job. Everything persistent is in D1. [Delivery](delivery.md) covers the pipeline around it.

## Paths Through The System

### Signing in

The client sends the browser to GitHub or Google, which returns it to the API with a code. The API checks the flow's state, exchanges the code, creates or finds the account and sets the session cookie. Every later request carries that cookie, which the API resolves to one account. [Auth and sessions](auth-and-sessions.md) has the sequence and its edge cases.

### Logging a measurement

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client
    participant A as API
    participant D as D1
    U->>C: Fills Entry and saves
    C->>C: Validates with the shared rules
    C->>A: Saves the day's measurement
    A->>A: Resolves the session to an account and validates again
    A->>D: Upserts the row for that account and date
    A-->>C: The saved measurement
    C->>C: Refreshes cached measurements and weekly data
    C-->>U: Returns to Home with a confirmation
```

The client and the API apply the same limits and derived-value rules from one shared module, so the form and the server cannot disagree. The week averages and comparison on Home are computed from the stored days, never stored. See [the client](client.md).

### The daily reminder

Every minute a scheduled job asks D1 for accounts with a reminder time and at least one device with the daily reminder on, keeps those whose local time matches and who have not logged today, and sends one push per device. [Daily reminder](daily-reminder.md) has the sequence. A second job on the same trigger, which acts every 15 minutes, sends the [water reminder](water-reminder.md) to accounts behind pace at one of their water checks, and a third sends the [weekly summary](weekly-summary.md) on Sunday evenings.

### Agent access

An agent presents a personal token to the collector route or to the MCP server; the token resolves to one account and the collector routes return that account's measurements and daily water totals while the MCP server also returns its goals, all read-only. [Agent access](agent-access.md) has the detail.

## Data Model

An account (a user) owns everything: its provider identities, sessions, measurements, personal tokens, push subscriptions and goals. A measurement is one row per account and date, with the optional metrics as nullable columns and joint pain in a child table. Derived values (BMI, body fat and muscle in kg), the weekly averages and a goal's progress are computed from stored rows and never stored. All data access goes through repositories built for one account, which filter every statement by it; the one deliberate exception is the scheduled notification jobs, which read across accounts. SQL stays inside those repositories so the planned move from D1 to Postgres touches only them ([ADR 0017](../decisions/0017-plan-serverless-postgres-migration-v2.md), [ADR 0060](../decisions/0060-drizzle-for-d1-queries-and-generated-migrations.md)). The tables, keys and lifecycles are in [Database](../reference/database.md), and the measurement rules in [Measurements](../reference/measurements.md).

## Trade-offs

- **One Worker for everything** gives one origin and one deploy, at the price of the reminder job, the API and the static assets sharing one deployment unit and one set of limits ([ADR 0040](../decisions/0040-serve-the-web-app-from-the-api-worker.md)).
- **Sessions in D1** make logout real and let a stolen cookie be revoked, at the price of one database read per authenticated request ([ADR 0044](../decisions/0044-multi-user-accounts-with-oauth-sign-in.md)).
- **OAuth only** means no password to protect or reset, but a person without a GitHub or Google account cannot sign in.
- **Linking accounts by verified email** is convenient across providers, and a recycled mailbox could open an old account; ADR 0044 records the risk.
- **A hand-written push sender** avoids a dependency that needs Node crypto, and the project then owns the encryption and signing code ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md)).
- **A minutely cron** allows any reminder time, and costs one D1 query a minute whether or not anyone is due.
- **A read-only agent door with static tokens** is simple to connect, and anyone holding a token reads that account's data until it is revoked; there are no scopes or expiry ([ADR 0047](../decisions/0047-read-only-collector-endpoint-authorized-by-personal-tokens.md)).
- **A separate preview environment** exercises each merge on a real Worker and D1, at the price of a second set of secrets and OAuth apps ([ADR 0041](../decisions/0041-release-gated-production-deploys-with-a-preview-environment.md)).
- **Sync only while the app is open** keeps offline logging free of Background Sync, which iOS lacks, at the cost of changes waiting until the next open.

## Scaling Limits

As of 2026-12 the owner is the only user, so no usage figures exist and the order below is reasoned from the design, not measured.

| Limit                                   | Consumed by                                                                                                      | What happens at it                                                                                                                                                                                                                                                        |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-up without a rate limit            | Anyone creating accounts                                                                                         | Empty accounts cost storage and nothing else, since each sees only its own rows ([ADR 0044](../decisions/0044-multi-user-accounts-with-oauth-sign-in.md))                                                                                                                 |
| The scheduled jobs' sequential sends    | Accounts due in the same minute, times their devices                                                             | The job sends one push at a time inside one scheduled run, so a crowd at one popular time could run past the run's time budget and miss the minute; nothing retries. The weekly summary concentrates this: every account in a time zone with it on is due at Sunday 20:00 |
| The D1 queries that read the candidates | Every minute (water every 15, the weekly summary only on Sunday and Monday in UTC), whether or not anyone is due | Each reads every account with its notification on, so it grows with the number of accounts that turned it on                                                                                                                                                              |
| Worker and D1 free-plan allowances      | Requests, scheduled runs and rows read or written                                                                | An overrun is refused by the provider instead of billed, and the app stops serving until the allowance resets; the paid step has not been measured                                                                                                                        |
| D1 database size                        | Measurements (a few hundred bytes a day per account)                                                             | Writes fail at the plan's size cap; the data is small enough that this binds last                                                                                                                                                                                         |
| A query's bound-parameter limit         | Queries that list ids                                                                                            | A query over many rows must filter by range or join instead of listing ids, or it fails; the code follows this already                                                                                                                                                    |

## Security

- **Browser to API.** The session cookie is `HttpOnly`, `Secure` and `SameSite=Lax`, and holds a random id whose hash is stored server-side, so a database leak does not yield usable cookies. See [auth and sessions](auth-and-sessions.md).
- **Account to account.** Every query on user data goes through a repository bound to one account, and tests assert that another account's rows never appear. The isolation rule is in the repository's agent instructions.
- **Agent to API.** A personal token reads measurements, goals and daily water totals and nothing else; the session cookie does not work on those doors and a token does not work on any other route. See [agent access](agent-access.md).
- **Secrets.** OAuth credentials, push keys and deployment credentials live only as Worker or GitHub secrets, never in the repository; a deploy fails before migrating when one is missing. See [delivery](delivery.md).
- **Logs.** Logs never hold OAuth codes, tokens, session ids, CSV contents or measurement values.
- **Backups.** Dumps are encrypted before they leave the pipeline, with the private key held only in the owner's password manager. See [delivery](delivery.md#backups).
- **Local sign-in and test hooks** exist only in local and end-to-end builds; the deployed bundles never include them.

## Recovery

- **Repairs itself:** an expired session is deleted on its next use; a push subscription the push service refuses is removed; a failed reminder for one device never stops the others.
- **Needs a restore:** a bad write or migration is undone with D1 Time Travel to the minute within 30 days; losing the database or the Cloudflare account is restored from the daily encrypted export, at most 24 hours old. Every restore also removes the sessions and API tokens revoked since its point, because the restore would bring them back. Both are runbooks: [restore to a point in time](../operations/restore-to-a-point-in-time.md) and [restore from the off-site dump](../operations/restore-from-the-off-site-dump.md).
- **Needs a human:** a failed backup run (GitHub emails the failure), a missing deploy secret (the deploy stops before it migrates), a revoked or leaked personal token, and a bad release, which is fixed by shipping a new one.

## Where To Go Next

- [Auth and sessions](auth-and-sessions.md): sign-in with GitHub and Google, sessions and account isolation.
- [The client](client.md): the PWA, routing, server state, languages and the service worker.
- [Daily reminder](daily-reminder.md): the scheduled job and the Web Push path.
- [Water reminder](water-reminder.md): the water checks and when one notifies.
- [Weekly summary](weekly-summary.md): the Sunday notification on the goal.
- [Agent access](agent-access.md): personal tokens, the collector route and the MCP server.
- [Delivery](delivery.md): checks, preview and production deploys, migrations and backups.
- [How the project is run](project-process.md): issues, reviews, releases and coding agents.
- [Database](../reference/database.md), [Measurements](../reference/measurements.md) and [API contract](../reference/api-contract.md): the lookups behind this page.
