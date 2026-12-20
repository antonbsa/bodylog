# Restore To A Point In Time

Use this page for a bad write or a bad migration in production when the damage is less than 30 days old. D1 Time Travel keeps a point-in-time history of `bodylog-prod`. For a deleted database or a lost account use [Restore from the off-site dump](restore-from-the-off-site-dump.md); for a migration with a recorded bookmark, [Undo a bad migration](undo-a-bad-migration.md) is the same restore with the bookmark already known. The preview database is not backed up.

## Prerequisites

- Wrangler authenticated for the account; run every command from `apps/api`.
- The moment just before the damage, as an RFC 3339 time or unix seconds.
- A CSV export of anything logged since that moment, if you can still sign in: the restore loses everything written after it.

## Steps

1. List what Time Travel has.

   ```sh
   npx wrangler d1 time-travel info DB --env production
   ```

2. Restore. **Destructive:** this rewrites the production database in place.

   ```sh
   npx wrangler d1 time-travel restore DB --env production --timestamp=<RFC 3339 or unix seconds>
   ```

   It prints the bookmark from just before the restore. Keep it: `npx wrangler d1 time-travel restore DB --env production --bookmark=<that bookmark>` undoes the restore.

3. Enter again the measurements logged after the chosen time.

## Check

```sh
npx wrangler d1 execute DB --env production --remote --command "SELECT COUNT(*) AS count, MAX(date) AS latest FROM measurements"
```

The count and latest date match the state at the chosen time, and the app signs in and shows History.

## When It Fails

| Symptom                                    | Cause                                                     | Fix                                                                  |
| ------------------------------------------ | --------------------------------------------------------- | -------------------------------------------------------------------- |
| The timestamp is rejected                  | It is older than 30 days, or not RFC 3339 or unix seconds | Pick a point listed by `time-travel info`, or use the off-site dump. |
| The restore went to the wrong moment       | The timestamp was wrong                                   | Restore to the bookmark printed by that restore, then try again.     |
| The command targets a placeholder database | `--env production` is missing                             | Add it.                                                              |
