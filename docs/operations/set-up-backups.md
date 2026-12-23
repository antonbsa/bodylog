# Set Up The Off-Site Backup

Use this page once, to make the daily encrypted D1 export to Backblaze B2 work ([ADR 0042](../decisions/0042-scheduled-encrypted-d1-exports-to-backblaze-b2.md)). What the workflow does each day is in [Delivery](../architecture/delivery.md#backups); the secret and variable names are in [configuration](../reference/configuration.md#github-actions). Until every step is done, keep the workflow disabled so the daily run doesn't fail and email every day.

## Prerequisites

- A Backblaze account and the `age` CLI (`age-keygen`).
- Admin access to the GitHub repository and `gh` authenticated.
- A password manager to store the private key.
- The `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets already set ([Set up preview](set-up-preview.md)); the token needs D1 edit permission.

## Steps

1. Disable the workflow until the setup is done.

   ```sh
   gh workflow disable backup-d1.yaml
   ```

2. **Encryption key.** Run `age-keygen -o weekilo-backup-key.txt`. Replace the comment in `infra/backups/age-recipient.txt` with the `age1...` public key it prints and commit that change. Store the whole key file (it holds the `AGE-SECRET-KEY-1...` private key) in the password manager, then delete the local copy. Without it, no dump can be decrypted.
3. **Bucket.** In the Backblaze console, open **B2 Cloud Storage → Buckets → Create a Bucket**. Give it a globally unique name (such as `weekilo-d1-backups-<random suffix>`), set **Files in Bucket** to **Private**, enable **Default Encryption**, leave **Object Lock** disabled and create it. The bucket card shows its **Endpoint**, such as `s3.us-west-004.backblazeb2.com`.
4. **Retention.** On the bucket card, open **Lifecycle Settings**, choose **Use custom lifecycle rules** and add one rule with an empty **File Name Prefix**, **Days Till Hide** `30` and **Days Till Delete** `1`. Each dump has its own name, so this hides it 30 days after upload and deletes it a day later.
5. **Application key.** Open **Application Keys → Add a New Application Key**. Name it `weekilo-backup-github`, set **Allow access to Bucket(s)** to the backup bucket only and **Type of Access** to **Read and Write**, and leave the file name prefix and duration empty. Copy the `keyID` and `applicationKey` right away: the console shows the application key only once.
6. **Daily caps.** Open **Caps & Alerts** and set the daily caps for storage, download bandwidth, Class B and Class C transactions to `$0`, so usage stays within the free allowance and an overrun returns `403` instead of billing. Add an alert email if you want a warning before a cap is hit.
7. **GitHub.** In **Settings → Secrets and variables → Actions**, add the secrets `B2_KEY_ID` (the `keyID`) and `B2_APPLICATION_KEY` (the `applicationKey`), and on the **Variables** tab `B2_BUCKET` (the bucket name), `B2_ENDPOINT` (the endpoint with `https://`, such as `https://s3.us-west-004.backblazeb2.com`) and `B2_REGION` (the region part of the endpoint, such as `us-west-004`).
8. **First run.** Enable the workflow and dispatch it once.

   ```sh
   gh workflow enable backup-d1.yaml
   gh workflow run backup-d1.yaml
   ```

## Check

The run succeeds, its job summary names the uploaded `weekilo-prod-<UTC timestamp>.sql.age` object and its size, and the object appears in the bucket. Then [rehearse a restore](rehearse-a-restore.md).

## When It Fails

| Symptom                                                                          | Cause                                                         | Fix                                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| The run fails early naming missing secrets or variables                          | A `B2_*` secret or variable isn't set                         | Add the one it names (step 7).                                                     |
| The run fails saying `age-recipient.txt` has no `age1...` public key             | Step 2 wasn't committed                                       | Commit the public key.                                                             |
| The import verification fails because `measurements` or `d1_migrations` is empty | The export is empty or broken                                 | Open the failed step's log; run `npx wrangler d1 export` by hand to see the error. |
| The upload is refused with `403`                                                 | A daily cap is hit, or the application key lacks write access | Check **Caps & Alerts** and the key's bucket and access type.                      |
