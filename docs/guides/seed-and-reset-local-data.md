# Seed And Reset Local Data

Use this page to change the measurements in your local database: reseed them, wipe them, or query them. It never touches deployed data. The seed's shape and flags are in [`infra/scripts/local-db/README.md`](../../infra/scripts/local-db/README.md).

## Prerequisites

- The app runs locally ([Run locally](run-locally.md)), so the local D1 exists.

## Steps

1. Add or update the default mocked measurements. They belong to the dev user that **Sign in as dev** uses, which the seed creates when missing, with every optional field and Water turned on unless you already changed them in Settings.

   ```sh
   npm run db:seed
   ```

2. Or clear the local measurements and seed them again. **Destructive:** `db:reset` deletes every local measurement first. It is local-only.

   ```sh
   npm run db:reset
   ```

3. For deterministic checks, pass a date. Without it the seed generates dates relative to today, so the weekly views stay useful over time.

   ```sh
   npm run db:seed -- --today 2026-06-11
   npm run db:reset -- --today 2026-06-11
   ```

4. The default history covers at least 90 days. To change it, add `--weeks N`: it seeds N full weeks before the current one (default 13).

   ```sh
   npm run db:seed -- --weeks 26
   ```

5. Query the local database.

   ```sh
   npm run db:query -- "SELECT COUNT(*) AS count FROM measurements"
   ```

## Check

The query returns the row count you expect, and History shows the seeded weeks. After a reset with `--today <date>`, the latest week ends on that date.

## When It Fails

| Symptom                                   | Cause                                              | Fix                                                                 |
| ----------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------- |
| The query errors with `no such table`     | The migrations were never applied to this local D1 | Run `npm run db:setup`.                                             |
| The seed adds nothing                     | `db:setup` seeds only an empty table               | Use `npm run db:seed`, or `npm run db:reset` to start over.         |
| The query shows no rows in a new worktree | Each worktree has its own local D1                 | Run `npm run db:setup` there first ([Run locally](run-locally.md)). |
