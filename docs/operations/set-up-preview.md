# Set Up Preview

Use this page to create the preview environment from nothing: its D1 database, its Worker and the repository credentials the deploy workflows need. What an environment is made of is in [configuration](../reference/configuration.md#environments); how deploys use it is in [Delivery](../architecture/delivery.md).

## Prerequisites

- A Cloudflare account and Wrangler authenticated for it ([Deploy manually](deploy-manually.md#prerequisites)).
- Admin access to the GitHub repository.
- An environment's OAuth apps and VAPID pair, or the means to create them ([Set an environment's secrets](set-secrets.md)).

## Steps

1. Create the database, from `apps/api`.

   ```sh
   npx wrangler d1 create weekilo-preview
   ```

2. Put the printed `database_id` in `[[env.preview.d1_databases]]` in `apps/api/wrangler.toml`, replacing the placeholder, and commit it.
3. Set the preview secrets ([Set an environment's secrets](set-secrets.md)); this also creates the `weekilo-preview` Worker.
4. Add the two repository secrets the deploy workflows read, under **Settings → Secrets and variables → Actions** (or `gh secret set <NAME>`):

   ```txt
   CLOUDFLARE_ACCOUNT_ID
   CLOUDFLARE_API_TOKEN
   ```

   The token needs the account permissions **Workers Scripts: Edit** and **D1: Edit**: the workflows list Worker secrets, apply D1 migrations, read the Time Travel bookmark, export production D1 for the backup and deploy both Workers.

5. Merge to `main`. The first deploy applies every migration to the empty database.

## Check

`gh secret list` shows both secrets, `npm run check-secrets:preview` prints `All required secrets present for --env preview.`, and the `Deploy preview` run succeeds and serves the app at the Worker's `workers.dev` URL.

## When It Fails

| Symptom                                     | Cause                                                       | Fix                                                                        |
| ------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| The deploy fails at the secrets check       | A secret is missing in the environment                      | The log names it; set it ([Set an environment's secrets](set-secrets.md)). |
| Migrations fail with an authorization error | The API token lacks **D1: Edit**                            | Edit the token's permissions, or create one that has both.                 |
| The deploy can't find the database          | `database_id` is still the placeholder, or wasn't committed | Put the id from step 1 in `wrangler.toml` and push.                        |
