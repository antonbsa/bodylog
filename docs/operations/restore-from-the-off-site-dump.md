# Restore From The Off-Site Dump

Use this page when the production database is deleted or the Cloudflare account is lost. The daily dump in Backblaze B2 is at most 24 hours old; for anything Time Travel still covers, use [Restore to a point in time](restore-to-a-point-in-time.md). How the dump is made is in [Delivery](../architecture/delivery.md#backups).

## Prerequisites

- The latest `weekilo-prod-<timestamp>.sql.age` file in the bucket, and access to the Backblaze console.
- The `age` private key, from the password manager. Without it the dump can't be read.
- The `age` CLI and Wrangler authenticated for the account. After losing the account, first set it up again ([Set up preview](set-up-preview.md) and [Set an environment's secrets](set-secrets.md)) for production.
- The decrypted dump holds every measurement in plain SQL: never commit it, and delete it when done.

## Steps

1. **Download.** In the Backblaze console, open the bucket's **Browse Files**, pick the latest `weekilo-prod-<timestamp>.sql.age` and download it.
2. **Decrypt.** Save the key from the password manager as `weekilo-backup-key.txt`.

   ```sh
   age --decrypt --identity weekilo-backup-key.txt --output dump.sql weekilo-prod-<timestamp>.sql.age
   ```

3. **Empty target.** The dump creates its tables with plain `CREATE TABLE`, so the target must not have them. After losing the database, create a new one from `apps/api` and put its `database_id` in `[env.production]` of `apps/api/wrangler.toml`.

   ```sh
   npx wrangler d1 create weekilo-prod
   ```

4. **Import.** **Writes to production:** it fills the new database. From `apps/api`. The dump includes `d1_migrations`, so a later `npx wrangler d1 migrations apply DB --env production --remote` applies only the migrations newer than the dump.

   ```sh
   npx wrangler d1 execute DB --remote --env production --file=dump.sql
   ```

5. **Sign everyone out and revoke every token.** The dump is up to 24 hours old and nothing records what was revoked since, so a session or token revoked in that time works again. **Writes to production.** Owners sign in again and create their API tokens again in their agents. An account deleted in that time is back too, with nothing recording it: tell users to delete it again.

   ```sh
   npx wrangler d1 execute DB --remote --env production --command "DELETE FROM sessions; DELETE FROM api_tokens"
   ```

6. **Clean up.** Delete `dump.sql`, the downloaded `.sql.age` file and the local key file.

## Check

```sh
npx wrangler d1 execute DB --env production --remote --command "SELECT COUNT(*) AS count, MAX(date) AS latest FROM measurements"
```

The count and latest date match production at the dump's time. Then sign in and open History; a token from before the restore answers `401`. The dump loses up to 24 hours: tell users, who can re-enter or re-import the gap.

## When It Fails

| Symptom                                          | Cause                                                                        | Fix                                                                                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| The import fails with `table ... already exists` | The target already has the tables                                            | Use a new empty database (step 3), or on a disposable one drop them first, as in [Rehearse a restore](rehearse-a-restore.md). |
| `age` can't decrypt the file                     | Wrong key, or the dump predates a key rotation                               | Use the private key matching the public key committed when the dump was made.                                                 |
| Sign-in fails after the restore                  | The new database has a new id not in `wrangler.toml`, or secrets are missing | Fix `database_id`, redeploy, and set the secrets ([Set an environment's secrets](set-secrets.md)).                            |
