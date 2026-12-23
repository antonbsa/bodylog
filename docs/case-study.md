# Case Study

Weekilo on one page: the problem, the constraints, how it works, the decisions that shaped it, the results and what it can't do yet. It takes about ten minutes; every section links deeper.

## At A Glance

- **What:** a personal, mobile-first PWA for logging daily bioimpedance readings and reading how this week compares with the last ([product](product.md)).
- **Built with:** TypeScript, React, Hono, Cloudflare Workers and D1 ([stack](architecture/overview.md#stack)).
- **Status:** in use by its owner, work began 2026-05-24, with open sign-up through GitHub and Google ([history](history.md)).

| Home                            | Entry                             | History                               | Trends                              |
| ------------------------------- | --------------------------------- | ------------------------------------- | ----------------------------------- |
| ![Home screen](images/home.png) | ![Entry screen](images/entry.png) | ![History screen](images/history.png) | ![Trends screen](images/trends.png) |

## The Problem

Daily scale readings lived in a spreadsheet that was slow to fill on a phone and hard to read as a week against the last. Weekilo makes logging a day one screen and shows the weekly comparison without any calculation ([the problem](product.md#the-problem), [alternatives](product.md#alternatives)).

## Constraints

- **Free to run and one maintainer**, so the design favors one small deployable and a tool used directly over portability ([constraints](architecture/overview.md#constraints-that-shape-the-design)).
- **Phone first**: daily logging happens on an installed iPhone app, which brings the platform's PWA and cookie limits ([auth and sessions](architecture/auth-and-sessions.md), [UI direction](product/ui-direction.md)).
- **Personal health data with open sign-up**, so one account must never see another's rows ([security](architecture/overview.md#security)).

## How It Works

```mermaid
flowchart LR
    user([User on a phone]) -->|loads the app, session cookie| worker[One Cloudflare Worker: web app, API, MCP, reminder job]
    worker --> d1[(D1 database)]
    agent([AI agent]) -->|personal token| worker
    worker -->|Web Push| user
    ci[GitHub Actions] -->|deploys| worker
    ci -->|daily encrypted export| b2[(Off-site backup)]
```

The phone loads the app and talks to the API on the same origin, signed in through GitHub or Google. The API stores one row per account and date in D1, and the weekly comparison is computed from those rows when Home is opened. An agent reads the same data through a personal token, a scheduled job sends the daily reminder, and a daily encrypted export leaves the provider. The full map is the [architecture overview](architecture/overview.md#paths-through-the-system).

## Key Decisions

- **One Worker serves the API and the web app.** One origin means no CORS and a first-party session cookie, at the cost of one deployment unit for everything ([ADR 0040](decisions/0040-serve-the-web-app-from-the-api-worker.md)).
- **OAuth only, with sessions in D1.** No passwords to keep and a logout that really ends a session, at the cost of one read per request and no sign-in without a GitHub or Google account ([ADR 0044](decisions/0044-multi-user-accounts-with-oauth-sign-in.md)).
- **Weekly numbers are computed, never stored, and never judged.** The partial current week is compared with the previous full week, with neutral variations, at the cost of recomputing them on every read ([ADR 0011](decisions/0011-compare-partial-current-week-to-previous-full-week.md), [ADR 0012](decisions/0012-use-neutral-variation-interpretation.md)).
- **Releases gate production, with a preview environment.** A merge never changes production by itself, at the cost of a second set of secrets and OAuth apps ([ADR 0041](decisions/0041-release-gated-production-deploys-with-a-preview-environment.md)).
- **A daily encrypted export to another provider.** A copy survives the loss of the Cloudflare account, at most a day old ([ADR 0042](decisions/0042-scheduled-encrypted-d1-exports-to-backblaze-b2.md)).
- **Read-only doors for agents, behind personal tokens.** Chat clients speak MCP and scripts speak JSON; tokens have no scopes or expiry ([ADR 0047](decisions/0047-read-only-collector-endpoint-authorized-by-personal-tokens.md), [ADR 0048](decisions/0048-read-only-mcp-server-authorized-by-personal-tokens.md)).
- **SQL stays in one layer.** The database is expected to move from D1 to Postgres, so queries live only in per-account repositories, at the cost of no database-specific shortcuts outside them ([ADR 0017](decisions/0017-plan-serverless-postgres-migration-v2.md), [ADR 0060](decisions/0060-drizzle-for-d1-queries-and-generated-migrations.md)).
- **Web Push from a cron trigger for the reminder.** A browser cannot schedule a notification itself, and the sender is hand-written, so the project owns the encryption and signing code ([ADR 0050](decisions/0050-daily-logging-reminder-via-web-push.md)).

## What Was Hard

- **WebKit dropped the session cookie after sign-in.** A cookie set on a redirect that ends a cross-site chain never reached the installed iPhone app, so the callback now answers with a page that sets the cookie and redirects on the client ([auth and sessions](architecture/auth-and-sessions.md), [ADR 0044](decisions/0044-multi-user-accounts-with-oauth-sign-in.md)).
- **The first mobile redesign stalled.** Its design system was built from tokens outward with no real brief. The second attempt started from the daily ritual and a written brief, tested as a prototype on the phone before any code ([history](history.md#mobile-redesign), [ADR 0051](decisions/0051-adopt-tailwind-and-shadcn-ui-design-system.md)).
- **The V1 and V2 plans stopped matching the code.** Task files drifted once work moved to issues, so they were deleted and their remaining scope tracked as issues ([ADR 0036](decisions/0036-track-tasks-only-as-github-issues.md), [history](history.md#replacing-the-spreadsheet)).

## Results

As of 2026-12:

| Measure       | Value                                                  | Source                                                    |
| ------------- | ------------------------------------------------------ | --------------------------------------------------------- |
| Users         | The owner only; usage figures are not recorded         | [Success metrics](product.md#success-metrics)             |
| Monthly cost  | $0, inside the free allowances                         | [Cost to run](product.md#cost-to-run)                     |
| Delivery pace | Work began 2026-05-24; releases from v0.1.0 to v0.5.0  | [Changelog](../CHANGELOG.md), [history](history.md)       |
| Reliability   | Not measured; no uptime or delivery-rate figures exist | [Scaling limits](architecture/overview.md#scaling-limits) |

## How The Project Is Run

Every change has an issue and a pull request, the same checks gate every merge, and the owner publishes each release by hand. Coding agents follow the repository's instructions and are blocked by hooks from destructive actions ([how the project is run](architecture/project-process.md)).

## Limits

- Logging needs the network; offline logging is pending ([#157](https://github.com/antonbsa/bodylog/issues/157)).
- Agent tokens have no scopes or expiry, and sign-up has no rate limit ([trade-offs](architecture/overview.md#trade-offs), [scaling limits](architecture/overview.md#scaling-limits)).
- A person without a GitHub or Google account cannot sign in, and deleting an account is done by email ([data and privacy](product.md#data-and-privacy)).
- It is a body-log tool, not a health advisor ([non-goals](product.md#non-goals)).

## Going Deeper

| Page                                              | Covers                                                    |
| ------------------------------------------------- | --------------------------------------------------------- |
| [Product](product.md)                             | Who it is for, behavior rules, cost and risks             |
| [Architecture overview](architecture/overview.md) | Components, paths, trade-offs, limits, security, recovery |
| [Delivery](architecture/delivery.md)              | Checks, deploys, migrations and backups                   |
| [Decisions](decisions/README.md)                  | One ADR per decision                                      |
| [Project history](history.md)                     | How the app got to its current shape                      |
| [Operations](operations/incident.md)              | Runbooks, starting with the incident page                 |
