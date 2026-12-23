# Configuration

Every environment variable and secret Weekilo reads, per environment, and the runbook that sets each one. The Worker's bindings live in `apps/api/wrangler.toml`; the names the Worker expects are typed in `AppBindings` (`apps/api/src/types.ts`).

## Conventions

- A secret's value is never in the repository: the name is documented here, the value lives where the "Set by" column says. Deployed secrets are Cloudflare Worker secrets, one set per environment.
- Each deployed environment has its own OAuth apps and VAPID pair ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md)).
- Height and time zone are per user and stored on `users`, so the Worker has no variable for them ([ADR 0046](../decisions/0046-per-user-height-and-device-time-zone.md)).
- A new variable or secret is added to this page, to `AppBindings`, to `REQUIRED_SECRETS` in `infra/scripts/deploy/check-secrets.mjs` when the deploy must fail without it, and to the runbook that sets it.

## Environments

| Environment | Worker            | D1 database       | Where                                                              |
| ----------- | ----------------- | ----------------- | ------------------------------------------------------------------ |
| Local       | `bodylog-dev`     | `bodylog-dev`     | `wrangler dev` on `http://localhost:8787`, behind Vite on `:5173`  |
| Preview     | `bodylog-preview` | `bodylog-preview` | its `workers.dev` URL, deployed on every merge to `main`           |
| Production  | `bodylog`         | `bodylog-prod`    | `https://weekilo.antonbsa.dev`, deployed on each published release |

Workers, databases and backup files keep the app's former name, BodyLog ([ADR 0069](../decisions/0069-rename-the-app-to-weekilo.md)).

## Worker Secrets And Variables

| Name                   | Kind     | Local                                                       | Preview | Production | Holds                                                       | Set by                                                                                                                                                 |
| ---------------------- | -------- | ----------------------------------------------------------- | ------- | ---------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GITHUB_CLIENT_ID`     | secret   | placeholder in `.env.development`, real one in `.env.local` | yes     | yes        | The environment's GitHub OAuth App client id                | [Set an environment's secrets](../operations/set-secrets.md); locally [Sign in with GitHub or Google locally](../guides/sign-in-with-oauth-locally.md) |
| `GITHUB_CLIENT_SECRET` | secret   | as above                                                    | yes     | yes        | That OAuth App's client secret                              | as above                                                                                                                                               |
| `GOOGLE_CLIENT_ID`     | secret   | as above                                                    | yes     | yes        | The Google OAuth client id                                  | as above                                                                                                                                               |
| `GOOGLE_CLIENT_SECRET` | secret   | as above                                                    | yes     | yes        | The Google OAuth client secret                              | as above                                                                                                                                               |
| `VAPID_PUBLIC_KEY`     | secret   | dev-only pair in `.env.development`                         | yes     | yes        | The Web Push application server key browsers subscribe with | [Set an environment's secrets](../operations/set-secrets.md)                                                                                           |
| `VAPID_PRIVATE_KEY`    | secret   | dev-only pair in `.env.development`                         | yes     | yes        | The matching private key the Worker signs pushes with       | as above                                                                                                                                               |
| `DEV_LOGIN_ENABLED`    | variable | `"true"` in `.env.development`                              | unset   | unset      | Turns on `POST /api/auth/dev-login`; unset answers 404      | Committed in `.env.development`; deployed environments never set it                                                                                    |

The six secrets are required in preview and production: each deploy runs `npm run check-secrets:<env>` and stops, naming the missing ones, before any migration. `APP_PASSWORD` and `SESSION_SECRET` are no longer read.

## Local Development Variables

`wrangler dev` reads `.env.development` (committed), then `.env.local` on top (gitignored, real values that exist nowhere else); a missing `.env.local` is skipped. In a worktree `.env.local` is not shared.

| Name               | Read by             | Holds                                                                                                                                       | Set by                                                |
| ------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `API_THROTTLE_MS`  | The Vite dev server | Milliseconds to delay every `/api` call; unset or `0` turns it off. Keep it out of `.env.development`, which Vite ranks above `.env.local`. | [See loading states](../guides/see-loading-states.md) |
| `WEEKILO_API_PORT` | The Vite proxy      | The API port `npm run dev` picked; set by the script, not by hand.                                                                          | `npm run dev`                                         |

## GitHub Actions

| Name                    | Kind     | Used by                     | Holds                                                                                      | Set by                                                        |
| ----------------------- | -------- | --------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `CLOUDFLARE_ACCOUNT_ID` | secret   | deploy and backup workflows | The Cloudflare account id                                                                  | [Set up preview](../operations/set-up-preview.md)             |
| `CLOUDFLARE_API_TOKEN`  | secret   | deploy and backup workflows | A token with **Workers Scripts: Edit** and **D1: Edit** on the account                     | as above                                                      |
| `B2_KEY_ID`             | secret   | `backup-d1.yaml`            | The Backblaze application key id, limited to the backup bucket                             | [Set up the off-site backup](../operations/set-up-backups.md) |
| `B2_APPLICATION_KEY`    | secret   | `backup-d1.yaml`            | That application key's secret                                                              | as above                                                      |
| `B2_BUCKET`             | variable | `backup-d1.yaml`            | The backup bucket's name                                                                   | as above                                                      |
| `B2_ENDPOINT`           | variable | `backup-d1.yaml`            | The bucket's S3 endpoint with `https://`, such as `https://s3.us-west-004.backblazeb2.com` | as above                                                      |
| `B2_REGION`             | variable | `backup-d1.yaml`            | The region part of the endpoint, such as `us-west-004`                                     | as above                                                      |

The backup's `age` private key is not a GitHub or Cloudflare secret: it lives only in the owner's password manager, and only its public key is committed, in `infra/backups/age-recipient.txt`. Losing the private key makes every dump unreadable. To rotate it, commit the new public key; dumps made before the change still need the old private key until the bucket's 30-day retention drops them.

## Wrangler Configuration

`apps/api/wrangler.toml` is the only Wrangler config:

- The top level is local dev only: worker `bodylog-dev`, and the `bodylog-dev` D1 binding with a placeholder `database_id`, so an accidental `--remote` without `--env` cannot reach deployed data. Assets stay out of it because `wrangler dev` fails when `apps/web/dist` is missing.
- `[env.production]` and `[env.preview]` each re-declare everything they need (name, observability, D1 binding, assets), because named environments don't inherit vars or bindings. A change to one's vars, assets or bindings is repeated in the other.
- The API's `dev` script passes `--local-upstream localhost:5173`, so the Worker derives OAuth callbacks from the Vite origin even though it listens on 8787.
- The cron trigger (`* * * * *`, the daily and water reminder jobs) exists only in production.
- `[env.e2e]` is never deployed: `npm run test:e2e:api` runs it locally.
- `not_found_handling = "single-page-application"` serves `index.html` for client routes such as `/history`. `run_worker_first = ["/api/*", "/import-format.md", "/mcp"]` sends every API request, including unknown ones, to the Worker for a JSON answer; the last two live outside `/api/*`, where the SPA fallback would otherwise win. `apps/web/public/_headers` keeps `Cache-Control: no-cache` on `/` and `/index.html`.
- The web app and the API share one origin, so the session cookie is first-party (`HttpOnly`, `SameSite=Lax`, `Secure` except on `localhost`), with no CORS and no API base URL. Each provider's `redirect_uri` is derived from the request origin, so an environment's OAuth clients only need matching callback URLs.

## Changing This

A new variable or secret updates this page, `AppBindings`, `REQUIRED_SECRETS` when its absence must fail the deploy, and the runbook in the "Set by" column, in the same change. A change to `wrangler.toml` updates the Wrangler section, and the same change in the other deployed environment.
