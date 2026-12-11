# API Guidance

The Hono Worker in `apps/api/src`, backed by D1. Shared code lives at the repo root: request and response schemas in `contracts/`, pure rules and limits in `domain/`, error classes in `infra/errors.ts`, generated SQL in `infra/migrations/`. The API never imports the web app's source (lint blocks it); it shares only those root folders.

## Layout

- `apps/api/src/features/<name>/`: one folder per feature, `routes.ts` plus its services. A service takes repositories as arguments, so HTTP and MCP share it.
- `apps/api/src/db/`: `schema.ts` is the only hand-written DB definition; `repositories/` has one file per table.
- `apps/api/src/http/`: request plumbing: validation, auth middleware, per-request repositories, credentials.
- A new data route: add its router to the prefix list in `apps/api/src/app.ts`, which guards each prefix with `requireSession` (guarding `/api/*` would turn unknown paths into 401 instead of 404).
- Token routes (collector, `/mcp`) sit outside that list and add `requireApiToken` per route; the session cookie never authorizes them (ADR 0047).

## Request validation

- A request schema lives in `contracts/` next to its response. The handler calls `parseBody`, `parseQuery` or `parseInput` from `apps/api/src/http/request-validation.ts` with an error code.
- A failed parse throws `createValidationError(code)`; the zod issues are never returned. A new rule adds a code to `ValidationErrorCode` and a row to its pt-BR message table.
- Limits (lengths, ranges) come from `domain/`, not literals in a route.
- Not zod today: path dates (`isDateOnly`), the goal PUT body (`validateGoalInput`), CSV multipart, and the collector and goal query strings. Follow the surrounding route when touching them.

## Response contracts

- Every JSON body is a schema in `contracts/`, exported with its inferred type under the same name. Handlers build the body with `satisfies <Contract>` and import it as a type only; production code never parses responses.
- Symptom: a route works but is missing from the contract registry, so `tests/api/response-contracts.test.ts` fails. Every mounted route needs a `"METHOD /path"` entry in `RESPONSE_CONTRACTS` in `tests/api/contracts.ts`: `{ status: schema }`, or `{}` for redirects, HTML, CSV, Markdown and MCP. Error statuses need no entry.
- API tests read bodies through `readBody(response, route, status)`, which checks status, content type and the whole body against the contract. A bare `response.json()` skips the shape check.

## Per-request user and repositories

- `requireSession` and `requireApiToken` set `user`, `userId` and `repositories` on the context. Handlers read `c.get("repositories")` and `c.get("user")` and never construct a repository.
- Repositories for user data (measurements, goals, API tokens) take the `userId` in the constructor and filter every statement by it. A new query on user data needs a case in `tests/api/user-isolation.test.ts`; a green feature test does not prove another user's rows stay out.
- Session and user load in one statement (`tests/api/request-statements.test.ts` counts them); keep extra reads out of the middleware.
- Direct construction is for code with no request user yet or at all: the auth routes, `oauth-flow.ts` and `session.ts`, the daily reminder and the e2e-only `apps/api/src/e2e.ts`. The MCP tools receive the request's repositories.
- The user's "today" and week come from `userTimeZone`, never the server clock.

## Errors and logging

- Throw an `AppError` subclass from `infra/errors.ts`; never build a failure body with `c.json`. Messages and actions are pt-BR user text, codes are English constants.
- `handleAppError` returns `AppError`s as is and logs nothing. Anything else logs one structured `console.error` entry and answers a generic 500 that never carries the cause (`tests/api/error-handling.test.ts`).
- Logs never hold OAuth codes or tokens, session ids, CSV contents or measurement values. Symptom: a library error logged whole leaks a token response through `cause`; log `name: message` as `oauth-flow.ts` does.

## Database

- Queries go through Drizzle inside `apps/api/src/db/` only; the `drizzle-orm` import is lint-restricted elsewhere. Use `sql` templates only for what Drizzle cannot express, and read rows with `columnsWithout` so internal columns stay out.
- Change the schema, then run `npm run db:generate -- --name <snake_case_name>` and read the generated SQL (it can recreate a table). `npm run db:check` and `tests/api/schema.test.ts` catch schema and migration drift. After a rebase conflict in the migrations, follow ADR 0060.
- D1 limits that bite here ([Cloudflare limits](https://developers.cloudflare.com/d1/platform/limits/)): 100 bound parameters per query, so filter by range or join instead of `IN (...)` over user rows (`readJointPain` does); a `db.batch()` counts as one query and is the transaction for multi-statement writes, and it needs at least one statement.
