# Sign In With GitHub Or Google Locally

Use this page to try the real GitHub or Google sign-in against your local app. Day-to-day work uses **Sign in as dev** and needs none of this. For how sign-in works see [Auth and sessions](../architecture/auth-and-sessions.md).

## Prerequisites

- The app runs locally on the default ports ([Run locally](run-locally.md)). The callback is registered for `http://localhost:5173`, so an instance moved to 5183 or higher can't sign in this way.
- A GitHub account or a Google Cloud project where you can create an OAuth client.

## Steps

1. For GitHub, create a separate OAuth App with `http://localhost:5173` as **Homepage URL** and `http://localhost:5173/api/auth/github/callback` as **Authorization callback URL**, and generate a client secret.
2. For Google, add `http://localhost:5173/api/auth/google/callback` as an **Authorized redirect URI** of an OAuth client.
3. Put the credentials in `.env.local` at the repository root. The file is gitignored and may hold real values: edit it in place, never replace it.

   ```txt
   GITHUB_CLIENT_ID="..."
   GITHUB_CLIENT_SECRET="..."
   GOOGLE_CLIENT_ID="..."
   GOOGLE_CLIENT_SECRET="..."
   ```

4. Restart `npm run dev`. `wrangler dev` loads `.env.local` after `.env.development`, so these replace the placeholders.

## Check

On the login screen, **Sign in with GitHub** (or Google) opens the provider's consent page and returns you to `http://localhost:5173` signed in.

## When It Fails

| Symptom                                              | Cause                                                                              | Fix                                                                    |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| GitHub rejects the request with a client id error    | `.env.local` is missing or the placeholder from `.env.development` is still in use | Set the real credentials and restart.                                  |
| The provider reports a callback mismatch             | The app runs on 5183 or higher, or the registered URL differs by port or path      | Run on 5173, or use **Sign in as dev**.                                |
| Sign-in fails from a phone through `npm run dev:lan` | The callback stays on `localhost`                                                  | Use **Sign in as dev** on the phone, and test real sign-in on preview. |
