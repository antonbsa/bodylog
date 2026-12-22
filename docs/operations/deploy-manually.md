# Deploy Manually

Use this page when the pipeline can't deploy (GitHub Actions is down, say) or to check the deploy configuration without deploying. Normally a merge deploys preview and a release deploys production ([Delivery](../architecture/delivery.md)).

## Prerequisites

- Wrangler authenticated: `npx wrangler login` once in a browser, or `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` set in a non-interactive shell such as CI or an agent session ([configuration](../reference/configuration.md#github-actions)).
- The environment's Worker secrets exist ([Set an environment's secrets](set-secrets.md)).
- Pending migrations applied ([Apply a migration](apply-a-migration.md)): a deploy never applies them.

## Steps

1. Check the configuration without deploying. The dry run lists the static assets and the `DB` binding.

   ```sh
   npm run build
   cd apps/api && npx wrangler deploy --dry-run --env production   # or --env preview
   ```

2. Deploy. Both scripts build `apps/web` and upload `apps/web/dist` as the Worker's static assets; the preview script builds with `--mode preview`, which gives the app its own icon, name and top strip, so don't deploy a plain `npm run build` there.

   ```sh
   npm run deploy           # production: wrangler deploy --env production
   npm run deploy:preview   # preview: --env preview
   ```

## Check

The dry run prints `env.DB (bodylog-prod)` (or `bodylog-preview`) and the uploaded asset size. After a deploy, `curl <environment URL>/api/health` answers `{ "ok": true }` ([configuration](../reference/configuration.md#environments)).

## When It Fails

| Symptom                                            | Cause                                                                     | Fix                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| The dry run can't find `apps/web/dist`             | The web app was not built                                                 | Run `npm run build` first.                                              |
| Wrangler asks to log in, or fails without a prompt | No credentials in this shell                                              | `npx wrangler login`, or export the two Cloudflare variables.           |
| A deployed Worker is named `bodylog-dev`           | `wrangler deploy` ran without `--env`, which uses the local-dev top level | Use the npm scripts, or pass `--env preview` or `--env production`.     |
| Sign-in fails after the deploy                     | A Worker secret is missing in that environment                            | `npm run check-secrets:preview` or `check-secrets:production` names it. |
