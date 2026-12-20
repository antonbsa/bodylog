# Apply A Migration

Use this page to apply pending D1 migrations to a deployed database by hand, or to query it. Normally the deploy workflows do it: preview on merge, production on release. Migrations are generated from `apps/api/src/db/schema.ts` and versioned under `infra/migrations/` as `<YYYYMMDDHHMMSS>_<snake_case_name>.sql` ([Database](../reference/database.md#changing-the-schema)).

## Prerequisites

- Wrangler authenticated ([Deploy manually](deploy-manually.md#prerequisites)).
- For production, a restore point: `npx wrangler d1 time-travel info DB --env production` from `apps/api` prints the current bookmark; note it ([Undo a bad migration](undo-a-bad-migration.md)).

## Steps

1. Apply the pending migrations. **Changes the target database:** every pending file is applied in order. Use `--env preview` for preview.

   ```sh
   npx wrangler d1 migrations apply DB --config apps/api/wrangler.toml --env production --remote
   ```

2. Query the result.

   ```sh
   npx wrangler d1 execute DB --config apps/api/wrangler.toml --env production --remote --command "SELECT COUNT(*) AS count FROM measurements"
   ```

## Check

Running step 1 again reports no migrations to apply, and the query returns the count you expect.

## When It Fails

| Symptom                                          | Cause                                                                 | Fix                                                                                                                               |
| ------------------------------------------------ | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| The command fails instead of reaching production | `--remote` without `--env` targets the top-level placeholder database | Add `--env production` or `--env preview`.                                                                                        |
| A migration fails                                | It doesn't work against the data already in the database              | Fix forward with a new migration and never edit an applied one; if data changed, [Undo a bad migration](undo-a-bad-migration.md). |
