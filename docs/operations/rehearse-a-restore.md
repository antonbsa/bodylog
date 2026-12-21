# Rehearse A Restore

Use this page every few months, and after changing the backup process, to prove the latest off-site dump restores. It restores into the preview environment, whose data is disposable; production is untouched ([ADR 0042](../decisions/0042-scheduled-encrypted-d1-exports-to-backblaze-b2.md)).

## Prerequisites

- The backup is set up and has run ([Set up the off-site backup](set-up-backups.md)).
- The `age` private key from the password manager, the `age` CLI and Wrangler authenticated; run the commands from `apps/api`.
- The preview environment exists ([Set up preview](set-up-preview.md)).

## Steps

1. Download and decrypt the latest dump to `dump.sql`: steps 1 and 2 of [Restore from the off-site dump](restore-from-the-off-site-dump.md#steps).
2. Reset preview. **Destructive, preview only:** this drops every app table, child tables before `users` because D1 enforces foreign keys.

   ```sh
   npx wrangler d1 execute DB --remote --env preview --command "DROP TABLE IF EXISTS water_logs; DROP TABLE IF EXISTS water_containers; DROP TABLE IF EXISTS measurement_joint_pain; DROP TABLE IF EXISTS measurements; DROP TABLE IF EXISTS goals; DROP TABLE IF EXISTS push_subscriptions; DROP TABLE IF EXISTS api_tokens; DROP TABLE IF EXISTS sessions; DROP TABLE IF EXISTS user_identities; DROP TABLE IF EXISTS users; DROP TABLE IF EXISTS d1_migrations"
   ```

   The list matches the tables in [Database](../reference/database.md#tables); when the schema gains one, add it here, children first.

3. Import the dump.

   ```sh
   npx wrangler d1 execute DB --remote --env preview --file=dump.sql
   ```

4. Read the result back.

   ```sh
   npx wrangler d1 execute DB --remote --env preview --command "SELECT COUNT(*) AS count, MAX(date) AS latest FROM measurements"
   ```

5. Reset preview again: run the command of step 2. The preview Worker is public on `workers.dev` and runs unreleased `main` code, so it must not keep every account's data, sessions and API tokens. The next preview deploy migrates the empty database again.
6. Delete `dump.sql`, the downloaded `.sql.age` file and the local key file.

## Check

Preview holds no tables. This lists none:

```sh
npx wrangler d1 execute DB --remote --env preview --command "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'sqlite_%'"
```

The step 4 count and latest date matched production at the dump's time. Note the date and result in the pull request that changes the backup process, or in a comment on the tracking issue for a routine rehearsal.

## When It Fails

| Symptom                                 | Cause                                            | Fix                                                                           |
| --------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------- |
| The import says a table already exists  | The reset list misses a table the schema now has | Drop the table it names (children first), add it to step 2, and import again. |
| The count is lower than production's    | The dump is older than the data you compare with | Compare with production at the dump's timestamp, not now.                     |
| The drop fails with a foreign-key error | A parent was dropped before its children         | Order the drops children first.                                               |
