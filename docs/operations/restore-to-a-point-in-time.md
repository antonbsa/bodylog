# Restore To A Point In Time

Use this page for a bad write or a bad migration in production when the damage is less than 30 days old. D1 Time Travel keeps a point-in-time history of `weekilo-prod`. For a deleted database or a lost account use [Restore from the off-site dump](restore-from-the-off-site-dump.md); for a migration with a recorded bookmark, [Undo a bad migration](undo-a-bad-migration.md) is the same restore with the bookmark already known. The preview database is not backed up.

## Prerequisites

- Wrangler authenticated for the account; run every command from `apps/api`.
- The moment just before the damage, as an RFC 3339 time or unix seconds.
- `jq`, to save which accounts, sessions and API tokens exist now.
- A CSV export of anything logged since that moment, if you can still sign in: the restore loses everything written after it.

## Steps

1. List what Time Travel has.

   ```sh
   npx wrangler d1 time-travel info DB --env production
   ```

2. Save the accounts and credentials that exist now. The restore brings back accounts deleted after the chosen time, and sessions and API tokens that were revoked or signed out after it; this writes the `DELETE` statements that remove them again, and keeps the ones that still exist. The file holds credential hashes: keep it out of git.

   ```sh
   npx wrangler d1 execute DB --env production --remote --json --command "SELECT id_hash FROM sessions" | jq -r '"DELETE FROM sessions WHERE id_hash NOT IN (\(.[0].results | map(.id_hash | @sh) | join(",")));"' > keep-credentials.sql
   npx wrangler d1 execute DB --env production --remote --json --command "SELECT id FROM api_tokens" | jq -r '"DELETE FROM api_tokens WHERE id NOT IN (\(.[0].results | map(.id | @sh) | join(",")));"' >> keep-credentials.sql
   npx wrangler d1 execute DB --env production --remote --json --command "SELECT id FROM users" | jq -r '"DELETE FROM users WHERE id NOT IN (\(.[0].results | map(.id | @sh) | join(",")));"' >> keep-credentials.sql
   cat keep-credentials.sql
   ```

   The file has three `DELETE` lines, each listing the ids that exist now. An empty list is valid SQL and deletes every row of that table. Deleting a user deletes everything it owns, so **remove the `users` line when the damage itself removed accounts**: it would delete again what the restore brings back.

3. Restore. **Destructive:** this rewrites the production database in place.

   ```sh
   npx wrangler d1 time-travel restore DB --env production --timestamp=<RFC 3339 or unix seconds>
   ```

   It prints the bookmark from just before the restore. Keep it: `npx wrangler d1 time-travel restore DB --env production --bookmark=<that bookmark>` undoes the restore.

4. Remove the accounts deleted and the credentials revoked after the chosen time, before anyone uses the app again. **Writes to production:** it deletes only rows the saved lists don't name.

   ```sh
   npx wrangler d1 execute DB --env production --remote --file=keep-credentials.sql
   ```

   Sessions and tokens created after the chosen time went with the restore: those users sign in again and recreate their tokens.

5. Delete `keep-credentials.sql`.
6. Enter again the measurements logged after the chosen time.

## Check

```sh
npx wrangler d1 execute DB --env production --remote --command "SELECT COUNT(*) AS count, MAX(date) AS latest FROM measurements"
```

The count and latest date match the state at the chosen time, and the app signs in and shows History. A personal token revoked after that time answers `401` on `/api/collector/measurements`.

## When It Fails

| Symptom                                         | Cause                                                           | Fix                                                                       |
| ----------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| The timestamp is rejected                       | It is older than 30 days, or not RFC 3339 or unix seconds       | Pick a point listed by `time-travel info`, or use the off-site dump.      |
| The restore went to the wrong moment            | The timestamp was wrong                                         | Restore to the bookmark printed by that restore, then try again.          |
| `keep-credentials.sql` is empty or lacks a line | Wrangler or `jq` failed in step 2 (not signed in, `jq` missing) | Fix it and save again before restoring: step 3 is the point of no return. |
| The command targets a placeholder database      | `--env production` is missing                                   | Add it.                                                                   |
