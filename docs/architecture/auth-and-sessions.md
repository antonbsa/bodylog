# Auth And Sessions

How an account signs in, stays signed in and is kept apart from every other account. Part of the [architecture overview](overview.md).

## Responsibility

Prove who is calling, give that identity a revocable session, and make every data query see only that account's rows. Personal tokens for agents are a separate door, described in [agent access](agent-access.md).

## How It Works

Accounts sign in with GitHub or Google through the OAuth authorization code flow with PKCE. There are no passwords, and anyone can create an account on a first sign-in ([ADR 0044](../decisions/0044-multi-user-accounts-with-oauth-sign-in.md)).

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant P as Provider
    participant D as D1
    B->>A: Starts sign-in (with the device language)
    A->>A: Keeps state and a PKCE verifier in a short-lived cookie
    A-->>B: Redirects to the provider
    B->>P: Authorizes Weekilo
    P-->>B: Redirects back with a code
    B->>A: Callback with code and state
    A->>A: Checks state against the cookie
    A->>P: Exchanges the code and reads the profile
    A->>D: Finds or creates the account and its identity
    A->>D: Stores the hash of a new random session id
    A-->>B: A page that sets the session cookie, then goes to Home
```

- **Accounts and identities.** An identity is a provider account; an account can hold one per provider. A new identity joins the account of an existing identity with the same verified email, otherwise it creates an account. An unverified email never joins anything, and an identity that already exists stays on its account even if its email changes.
- **Why a page, not a redirect.** The callback answers with a page that sets the cookie and redirects on the client, because WebKit drops a cookie set on a redirect that ends a cross-site chain. A failure redirects to the login screen with an error code and sets no session.
- **Sessions live in D1.** The cookie holds a random id; only its SHA-256 is stored, with an expiry. A session lasts 30 days, renews while in use and ends at most 180 days after sign-in. An expired session is deleted when it is next seen, and each sign-in sweeps the expired ones, so no scheduled job is needed. Logout deletes the row, so a copied cookie stops working.
- **Deleting an account is one row.** `DELETE /api/me` deletes the user, and cascades remove its identities, sessions, tokens and data, so every device and agent is signed out at once and nothing is kept ([ADR 0071](../decisions/0071-delete-accounts-for-real.md)). Signing in again with the same provider account creates a new, empty account.
- **Writes check their origin.** The cookie is `SameSite=Lax`, which still travels with a request from a sibling app on the same site, and a form or `text/plain` POST needs no preflight. Session writes and logout therefore go through Hono's `csrf` middleware, which answers 403 unless the browser says the request is same-origin. `/api/collector/*` and `/mcp` use a bearer token, not the cookie, so they are not checked.
- **Account isolation.** Every request behind the session guard gets repositories built for its account, and each statement filters by that account. A new query on user data must come with a case in the user-isolation tests, which fail when another account's rows leak.
- **The guard applies by default.** Each data router is mounted behind the session guard; the public routes are the sign-in flow, the health check and the import-format page.
- **Language at sign-up.** The device's language travels through the flow, so a new account starts in it; an existing account keeps its own ([ADR 0056](../decisions/0056-english-base-language-with-pt-br-and-es-translations.md)).
- **Local sign-in.** A development-only route signs in as a seed user when the environment enables it, and the end-to-end build has a route that creates sessions for tests; neither exists in a deployed bundle.

## Failure Modes

| Failure                                                                                       | What handles it                                                                               |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The user cancels on the provider, the state is missing or expired, or the code exchange fails | The callback redirects to the login screen with a distinct error code and no session          |
| An expired or unknown session cookie                                                          | The guard answers 401; the client shows the login screen                                      |
| A provider is down                                                                            | Sign-in with it fails; the other provider keeps working, and a person with one provider waits |
| Google's consent screen is left in testing                                                    | Only listed test users can sign in, so it must stay published                                 |
| A secret for one provider is missing                                                          | The deploy stops before migrating, naming it                                                  |

## Known Limits

- A person without a GitHub or Google account cannot sign in ([#226](https://github.com/antonbsa/weekilo/issues/226)).
- Sign-up has no rate limit; abuse costs storage, not privacy.
- An identity's stored email refreshes only when that identity signs in, so a reissued mailbox could join an old account; two simultaneous first sign-ins can create two accounts for one email.
- Each deployed environment needs its own GitHub OAuth app, since one app accepts a single callback address ([ADR 0044](../decisions/0044-multi-user-accounts-with-oauth-sign-in.md)).
- The Google ID token's signature is not verified, because it arrives over TLS directly from the issuer, as the OpenID Connect specification allows.
