# Run Locally

Use this page to get the API Worker, the web app and a local D1 database running on your machine. For how the pieces fit see the [architecture overview](../architecture/overview.md).

## Prerequisites

- Node.js at the version in `.nvmrc`, through `nvm`.
- A clone of the repository (or a worktree).

## Steps

1. Install the dependencies.

   ```sh
   nvm use
   npm install
   ```

2. Apply the local migrations and seed the default measurements. It seeds only when the local `measurements` table is empty, so it is safe to repeat. `npm run dev` never does this for you.

   ```sh
   npm run db:setup
   ```

3. Start both servers.

   ```sh
   npm run dev
   ```

To run one side only, use `npm run dev:api` or `npm run dev:web`. `npm run dev:lan` also exposes the web app on the local network (`--host 0.0.0.0`) for opening it from a phone on the same Wi-Fi; GitHub and Google sign-in don't work there, so use **Sign in as dev** ([Sign in with GitHub or Google locally](sign-in-with-oauth-locally.md)). Saved to a Home Screen, it is BodyLog Dev with an orange icon; iOS keeps the icon and name from when it was saved, so remove and add an older one again.

## Check

The first output line names the URL, `http://localhost:5173` by default. Open it and tap **Sign in as dev**: it signs in as the local seed user, and Home shows the seeded measurements. The API answers on `http://localhost:8787`, and Vite proxies `/api` and `/mcp` to it.

When another checkout already holds a port, both move up by 10 together (5183/8797, then 5193/8807, skipping the E2E ports 5174/8788), and each worktree has its own local D1.

## When It Fails

| Symptom                                      | Cause                                                                         | Fix                                                                                                     |
| -------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm install` fails with `EBADENGINE`        | `engine-strict=true` and the Node version differs from `.nvmrc`               | Run `nvm use` (or `nvm install`), then install again.                                                   |
| The app loads but History and Home are empty | The local database was never set up, or this worktree has its own empty D1    | Run `npm run db:setup`. A database from before accounts comes back empty and gets the seed again.       |
| There is no **Sign in as dev** button        | A production build is being served; the button exists only under `vite serve` | Use `npm run dev`, not a build.                                                                         |
| `POST /api/auth/dev-login` answers 404       | `DEV_LOGIN_ENABLED` is not `"true"` in the Worker's env                       | Keep `DEV_LOGIN_ENABLED="true"` in `.env.development` ([configuration](../reference/configuration.md)). |
| One server exits and the other stops with it | Intended: a failed API never leaves the web app running alone                 | Read the error above the exit line and fix that side.                                                   |
