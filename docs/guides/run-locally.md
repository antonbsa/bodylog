# Run Locally

Setting up a machine to run BodyLog: the API Worker through Wrangler, the web app through Vite, and a local D1 database.

## Prerequisites

- Node.js at the version in `.nvmrc`. `engine-strict=true` makes installs fail with `EBADENGINE` on any other version, so run `nvm use` first.

## Install

```sh
nvm use
npm install
```

## Set Up the Database

```sh
npm run db:setup
```

This applies local D1 migrations and seeds the default mock measurements only when the local `measurements` table is empty. It is safe to run repeatedly. Seeded measurements belong to the dev user that **Entrar como dev** signs in as, which the seed creates when missing. Migration `0003` drops every measurement that existed before it, so a local database from before accounts comes back empty and gets the seed again.

`npm run dev` does not run migrations or seed data, so starting the servers never changes development data unexpectedly.

To change the schema, edit `apps/api/src/db/schema.ts`, run `npm run db:generate -- --name <snake_case_name>` to generate the migration into `infra/migrations/`, and `npm run db:setup` to apply it locally. `npm run db:check` validates the generated migration files ([ADR 0060](../decisions/0060-drizzle-for-d1-queries-and-generated-migrations.md)).

Seed or update the default mocked measurements, or clear local measurements and seed them again:

```sh
npm run db:seed
npm run db:reset
```

`db:reset` is local-only but intentionally destructive: it clears local measurements before recreating the default seed data.

The seed script generates dates relative to the current date, so the weekly views stay useful over time. For deterministic checks, pass an explicit date:

```sh
npm run db:seed -- --today 2026-06-11
npm run db:reset -- --today 2026-06-11
```

The seed data shape and command details are in [`infra/scripts/local-db/README.md`](../../infra/scripts/local-db/README.md).

Run ad hoc queries against the local database:

```sh
npm run db:query -- "SELECT COUNT(*) AS count FROM measurements"
```

## Start

```sh
npm run dev
```

This starts the API Worker on `http://localhost:8787` and the web app on `http://localhost:5173`; Vite proxies `/api` and `/mcp` to the Worker. When another checkout (a worktree, say) already holds either port, both move up by 10 together (5183/8797, then 5193/8807, and so on, skipping the E2E ports 5174/8788), and the first output line names the URL to open; each worktree has its own local D1, so run `npm run db:setup:local` in a new one first. Under `vite serve` the login screen shows **Entrar como dev**, which calls `POST /api/auth/dev-login` and signs in as the local seed user that owns the seeded measurements; it works because the committed `.env.development` sets `DEV_LOGIN_ENABLED="true"`, and production builds leave the button out. **Entrar com GitHub** needs a real GitHub OAuth App ([Environment setup](../operations/environment-setup.md#local-github-sign-in)). If either side exits, the other is stopped too, so a failed API never leaves the web app running on its own.

To run one side only:

```sh
npm run dev:api
npm run dev:web
```

`npm run dev:lan` also exposes the web app on the local network (`--host 0.0.0.0`), for opening it from a phone on the same Wi-Fi; use **Entrar como dev** there, since GitHub sign-in only works from `localhost` ([Environment setup](../operations/environment-setup.md#local-github-sign-in)).

## See Loading States

The local API answers too fast to notice spinners and skeletons. Set `API_THROTTLE_MS` to a number of milliseconds to delay every `/api` call:

```sh
API_THROTTLE_MS=1500 npm run dev
```

It only affects the Vite dev server, and unset or `0` turns it off. In a worktree, where `.env.local` is not shared, the inline form is the quickest; to keep it, put `API_THROTTLE_MS=1500` in that worktree's `.env.local`. Keep it out of `.env.development`: Vite gives that file precedence over `.env.local`, so it would silently override your value.

## Try the MCP Server

Create a token in Settings, then run `npx @modelcontextprotocol/inspector` and connect with the Streamable HTTP transport to `http://localhost:5173/mcp`, adding the header `Authorization: Bearer <token>`; its Tools, Resources and Prompts tabs list and run what the server offers. With curl, send `Accept: application/json, text/event-stream`, since the SDK rejects a request that lacks either type, and expect each reply as an SSE `data:` frame ([MCP](../reference/api-contract.md#mcp)).

## Check It Works

```sh
npm run typecheck
npm run lint
npm run test:unit
npm run test:e2e
npm run test:e2e:api
```

Each directory under `tests/` is a tier: `npm run test:unit` runs `tests/{api,web,infra}`, `npm run test:e2e` the mocked-API browser flows in `tests/e2e`, and `npm run test:e2e:api` the real-API flows in `tests/e2e-api`. `npm run build` builds the web app into `apps/web/dist`, which is what production serves.

## Next

Shipping a change is in [Deploying](../operations/deploying.md).
