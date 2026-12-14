# Set An Environment's Secrets

Use this page to create or rotate the Worker secrets of a deployed environment. The names, their meaning and which environments need them are in [configuration](../reference/configuration.md#worker-secrets-and-variables); the sign-in design is in [Auth and sessions](../architecture/auth-and-sessions.md).

## Prerequisites

- Wrangler authenticated for the account ([Deploy manually](deploy-manually.md#prerequisites)); every command runs from `apps/api`.
- Each deployed environment has its own GitHub OAuth App, since an OAuth App accepts a single callback URL. Google's client accepts several redirect URIs, so one client can serve every environment.

## Steps

1. **GitHub OAuth App.** Under GitHub **Settings → Developer settings → OAuth Apps → New OAuth App**, set the environment's URL as **Homepage URL** and `<that URL>/api/auth/github/callback` as **Authorization callback URL**, then generate a client secret. Production's URL is `https://bodylog.antonbsa.dev`; preview's is its Worker's `workers.dev` URL.
2. **Google OAuth client.** In the Google Cloud console (**Google Auth Platform → Clients**), configure the consent screen with the `openid`, `email` and `profile` scopes and create a client of type **Web application** with `<URL>/api/auth/google/callback` as an **Authorized redirect URI** for each environment. To publish the production consent screen (**Audience → Publish app**), set under **Branding** `https://bodylog.antonbsa.dev` as home page, `https://bodylog.antonbsa.dev/privacy` as privacy policy and `antonbsa.dev` as authorized domain; a screen left in **Testing** admits only its listed test users.
3. **VAPID pair.** Generate a separate pair per environment ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md)): the public key is the uncompressed P-256 point and the private key its scalar `d`, both base64url.

   ```sh
   node -e 'crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign"]).then(async k=>{const raw=Buffer.from(await crypto.subtle.exportKey("raw",k.publicKey));const jwk=await crypto.subtle.exportKey("jwk",k.privateKey);console.log("VAPID_PUBLIC_KEY="+raw.toString("base64url"));console.log("VAPID_PRIVATE_KEY="+jwk.d)})'
   ```

4. **Set the six secrets.** Each command prompts for the value; never put one in `wrangler.toml` or the repository. Replace `<env>` with `production` or `preview`.

   ```sh
   cd apps/api
   npx wrangler secret put GITHUB_CLIENT_ID --env <env>
   npx wrangler secret put GITHUB_CLIENT_SECRET --env <env>
   npx wrangler secret put GOOGLE_CLIENT_ID --env <env>
   npx wrangler secret put GOOGLE_CLIENT_SECRET --env <env>
   npx wrangler secret put VAPID_PUBLIC_KEY --env <env>
   npx wrangler secret put VAPID_PRIVATE_KEY --env <env>
   ```

5. **Preview's redirect URIs.** For preview, the GitHub callback is the preview Worker's `workers.dev` URL plus `/api/auth/github/callback`, and the Google redirect URI that URL plus `/api/auth/google/callback`. For production they are `https://bodylog.antonbsa.dev/api/auth/github/callback` and `.../google/callback`.
6. **Retire old secrets.** `APP_PASSWORD` and `SESSION_SECRET` are no longer read. Once the release that removes them is deployed, delete them:

   ```sh
   npx wrangler secret delete <NAME> --env <env>
   ```

## Check

```sh
npm run check-secrets:production   # or check-secrets:preview
```

It prints `All required secrets present for --env <env>.`, or names each missing secret. Then sign in with GitHub and Google on that environment. Rotating a client secret signs nobody out, since sessions live in D1; changing the VAPID public key invalidates every stored subscription, so each device must turn its reminder off and on again.

## When It Fails

| Symptom                                              | Cause                                                  | Fix                                                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| A deploy stops at `check-secrets`                    | A secret is missing in that environment                | The log names it; `wrangler secret put` it.                                                           |
| The provider reports a redirect or callback mismatch | The callback URL differs from the environment's origin | Fix the URL in the OAuth app or client; each provider's `redirect_uri` comes from the request origin. |
| Google admits only a few accounts                    | The production consent screen is still in **Testing**  | Publish it (step 2).                                                                                  |
| Reminders stop arriving on every device              | The VAPID public key changed                           | Each device turns its reminder off and on again.                                                      |
