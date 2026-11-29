# Deploying

BodyLog runs as one Cloudflare Worker per environment, each serving the built web app and the API (`0040-serve-the-web-app-from-the-api-worker.md`): `bodylog-preview` for every push of `main`, and `bodylog` at `https://bodylog.antonbsa.dev` for each release tag (`0041-release-gated-production-deploys-with-a-preview-environment.md`). Both run on GitLab CI from `.gitlab-ci.yml` while GitHub Actions is unavailable to the repo (`0050-ci-and-deploys-on-gitlab-ci.md`); GitLab setup is in [Environment setup](environment-setup.md#gitlab-ci). Standing up the Cloudflare side is in [Environment setup](environment-setup.md); the secrets each environment needs are in [Secrets](secrets.md).

## Automatic Deploys

GitLab only sees what is pushed to it, so every push goes through `origin`, which pushes to GitHub and GitLab at once.

- **Checks.** Every branch push runs the `quality` job (lint, format, typecheck, build, `check-docs`) and the `tests` job (`test:unit`, `test:e2e`, `test:e2e:api`), the latter only when the branch changes code against `main` (docs-only branches skip it). GitHub PR pages don't show them: check the branch's pipeline on GitLab before merging.
- **Preview.** After merging a PR on GitHub, push `main` to GitLab from a local clone: `git fetch origin && git push origin origin/main:main`. The `deploy-preview` job checks the preview secrets (`npm run check-secrets:preview`), applies pending D1 migrations to `bodylog-preview` and runs `npm run deploy:preview`. A merge commit from a GitHub PR (`Merge pull request #…`) skips the checks its branch already passed; any other push of `main` runs them first.
- **Production.** Pushing a `vMAJOR.MINOR.PATCH` tag runs both checks against the tagged commit, then the `deploy-production` job checks the production secrets (`npm run check-secrets:production`), prints a D1 Time Travel bookmark in the job log, applies pending migrations to `bodylog-prod` and runs `npm run deploy`.

Both deploy jobs read the `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` CI/CD variables. A failed check, missing secret or failed migration stops the pipeline before the deploy. Deploys of one environment queue on a resource group (`deploy-preview` / `deploy-production`) and are never cancelled mid-run.

## Cutting a Release

Releases are tagged `vMAJOR.MINOR.PATCH`, starting at `v0.2.0`; the tag is the version of record, the `package.json` versions are not bumped, and there is no CHANGELOG file.

1. Check that the `main` commit to ship deployed to preview and works there.
2. Pick the next version: patch for fixes only, minor for new behavior or a migration.
3. Tag that commit and push the tag; the push starts the production deploy:

   ```sh
   git tag v0.2.0 <commit-sha> && git push origin v0.2.0
   ```

4. Optionally, publish a GitHub release on the tag for notes generated from the merged PRs (`gh release create v0.2.0 --generate-notes --draft`, then review and publish it on GitHub). The notes follow the categories in `.github/release.yml`; PRs labeled `skip-changelog` are left out. Call out any migration in them.

## Undoing a Bad Migration

Before applying migrations, the production deploy prints the output of `wrangler d1 time-travel info DB --env production` in its job log under "D1 bookmark before migrations". To roll the database back to that point, from `apps/api`:

```sh
npx wrangler d1 time-travel restore DB --env production --bookmark=<bookmark>
```

The restore replaces the whole database, including any measurement written after the bookmark, so export a CSV first if the app was used in between. Then ship code that matches the restored schema (a new release on an earlier commit, or a fix), since the next release re-applies every migration the restored database no longer records.

## Deploying Manually

```sh
npm run deploy           # builds apps/web, then `wrangler deploy --env production` from apps/api
npm run deploy:preview   # same, with `--env preview`
```

Both upload `apps/web/dist` as the Worker's static assets. Neither applies migrations. The top level of `apps/api/wrangler.toml` is local dev only; deployed environments always go through `--env preview` or `--env production`.

Locally, authenticate Wrangler once through the browser with `npx wrangler login`. In a non-interactive environment, such as CI or an agent session, Wrangler needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` set before deploying.

## Checking the Config Without Deploying

```sh
npm run build
cd apps/api && npx wrangler deploy --dry-run --env production   # or --env preview
```

The dry run lists the static assets and the `DB` binding.

## Applying a Migration

Migrations are versioned under `infra/migrations/` (named `<YYYYMMDDHHMMSS>_<snake_case_name>.sql`, ADR 0045), and the deploy jobs apply pending ones: preview on a push of `main`, production on a release tag. To apply them to production by hand:

```sh
npm run db:migrate:remote
```

Query production ad hoc with:

```sh
npm run db:query:remote -- "SELECT COUNT(*) AS count FROM measurements"
```

Both scripts pass `--env production`; without it, `--remote` targets the placeholder local database and fails instead of reaching production data. For preview, run the same `wrangler d1` commands from `apps/api` with `--env preview --remote`.
