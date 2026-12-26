# Run The Checks

Use this page before opening a pull request, to run what CI runs. Each directory under `tests/` is a tier; CI's workflows are described in [Delivery](../architecture/delivery.md).

## Prerequisites

- Dependencies installed ([Run locally](run-locally.md)).

## Steps

1. Typecheck, lint and run the unit tier (`tests/{api,web,infra}`).

   ```sh
   npm run typecheck
   npm run lint
   npm run test:unit
   ```

2. Run the browser flows against a mocked API (`tests/e2e`) and against the real API (`tests/e2e-api`).

   ```sh
   npm run test:e2e
   npm run test:e2e:api
   ```

3. Check the documentation links and, when you touched the web app, that it builds into `apps/web/dist`, which is what production serves.

   ```sh
   npm run check-docs
   npm run build
   ```

While iterating, run a single file or test name instead of a whole tier.

The mocked browser flows are split by layout ([ADR 0074](../decisions/0074-give-wide-screens-their-own-layout.md)), one Playwright project each:

| Project  | Specs                        | Width  |
| -------- | ---------------------------- | ------ |
| `narrow` | `tests/e2e`, outside `wide/` | 1023px |
| `wide`   | `tests/e2e/wide`             | 1024px |

A test of what only wide screens show, or of crossing the limit, goes in `wide/`; everything else runs in the narrow layout. To run one layout, use `npm run test:e2e -- --project=wide`.

## Check

Every command exits 0.

## When It Fails

| Symptom                                    | Cause                                             | Fix                                                                                          |
| ------------------------------------------ | ------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `EBADENGINE` on any `npm` command          | Wrong Node version                                | `nvm use`.                                                                                   |
| An E2E run cannot bind its port            | Another process holds the E2E port (5174 or 8788) | Stop your own leftover process; leave one that another session owns running and retry later. |
| `npm run check-docs` reports a broken link | A page moved or a heading changed                 | Fix the link it names, or run `npm run docs:index` for the ADR index.                        |
