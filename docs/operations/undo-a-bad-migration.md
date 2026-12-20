# Undo A Bad Migration

Use this page after a production release applied a migration that damaged data or broke the app. Before applying migrations, the production deploy records a D1 Time Travel bookmark in its job summary; this page rolls the database back to it. For why see [Delivery](../architecture/delivery.md).

## Prerequisites

- The `Deploy release` run of the bad release and its job summary, which holds "D1 bookmark before migrations".
- Wrangler authenticated for the account; the command runs from `apps/api`.
- If the app was used after the deploy, a CSV export of what was logged since: the restore replaces the whole database.

## Steps

1. Copy the bookmark from the run's job summary.
2. Restore. **Destructive:** this replaces the whole production database, including every measurement written after the bookmark.

   ```sh
   npx wrangler d1 time-travel restore DB --env production --bookmark=<bookmark>
   ```

   It prints the bookmark from just before the restore; keep it, since restoring to that one undoes this step.

3. Ship code that matches the restored schema: publish a new release on an earlier commit, or a fix ([Cut a release](cut-a-release.md)). The next release re-applies every migration the restored database no longer records.
4. Enter again the measurements logged since the bookmark.

## Check

```sh
npx wrangler d1 execute DB --env production --remote --command "SELECT COUNT(*) AS count, MAX(date) AS latest FROM measurements"
```

The count and latest date match the state before the bad release, and the app signs in and shows History.

## When It Fails

| Symptom                                            | Cause                                                         | Fix                                                         |
| -------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- |
| The job summary has no bookmark                    | The run stopped before the bookmark step, so no migration ran | Nothing to undo; fix the cause of the failed run.           |
| The next release fails at the migration step again | The bad migration is still in the code                        | Revert or fix it before publishing.                         |
| The app errors after the restore                   | The deployed code expects the newer schema                    | Publish a release on the earlier commit (step 3).           |
| The bookmark is rejected                           | It is older than the 30-day Time Travel window                | Use the [off-site dump](restore-from-the-off-site-dump.md). |
