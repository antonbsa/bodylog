# API Guidance

The Hono Worker in `apps/api/src`, backed by D1. Request and response schemas live in root `contracts/`, limits in `domain/`, error classes in `infra/errors.ts`.

## Rules no check enforces

- A new query on user data needs a case in `tests/api/user-isolation.test.ts`; feature tests stay green when another user's rows leak.
- Logs never hold OAuth codes or tokens, session ids, CSV contents or measurement values. Log a library error as `name: message`, as `oauth-flow.ts` does: its `cause` can carry a token response. A failed Drizzle query carries its bound parameters in `message`, `stack` and `params`: log it through `describeError` (`apps/api/src/db/describe-error.ts`), never the raw error.
- The user's "today" and week come from `userToday` and `resolveTimeZone`, never the server clock; tests in UTC pass while users near midnight get the wrong day.
- Parse request input with `parseBody`, `parseQuery` or `parseInput` from `apps/api/src/http/request-validation.ts`; a failure throws `createValidationError(code)`, which keeps zod issues out of the response.
- API tests read bodies with `readBody(response, route, status)` from `tests/api/contracts.ts`; a bare `response.json()` skips the contract check.
- Read rows with `columnsWithout` so internal columns stay out of responses.
- Routes handle HTTP only (parsing, guards, status codes), product behavior sits in the feature's service functions, and SQL stays in `apps/api/src/db/` repositories. Lint holds only the SQL boundary, so a rule written inside a route passes every check and then can't be reused by the collector or MCP, which call the service; extract it when a route grows one.

## Database

- After a schema change run `npm run db:generate -- --name <snake_case_name>` and read the SQL (it can recreate a table). Migration conflict after a rebase: ADR 0060.
- D1 allows 100 bound parameters per query ([Cloudflare limits](https://developers.cloudflare.com/d1/platform/limits/)): filter by range or join instead of `IN (...)` over user rows, as `readJointPain` does. A `db.batch()` is the transaction for multi-statement writes and needs at least one statement.
