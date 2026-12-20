---
status: Accepted
area: product
amends: ["0050"]
amended-by: ["0064"]
---

# 0063 — Offline-first Logging with a Persisted Cache and an Outbox

## Status

Accepted

## Context

ADR 0029 planned offline-first logging for V2, and ADR 0050 later kept the service worker push-only, with offline behavior out of scope. Until now a cold open of the installed app started empty until the API answered, a failed session check read as signed out, and a write made offline failed right away. The installed iOS app is the main target, and iOS has no Background Sync, so anything queued can only be sent while the app is open ([#157](https://github.com/antonbsa/bodylog/issues/157)).

## Decision

- **Reads: a persisted query cache.** The TanStack Query cache is persisted to IndexedDB with `@tanstack/react-query-persist-client`, `@tanstack/query-async-storage-persister` and `idb-keyval`. Only `session-user`, `dashboard`, `goal`, `goal/at-start`, `api-tokens` and the `measurements/` keys `seven-days`, `history-weeks`, `trends`, `by-date`, `previous` and `month` are stored; goal history is not. The stored cache carries a format version (`PERSIST_FORMAT_VERSION`) and is dropped when it changes, not on every build, so the first open after a deploy still shows last-known data. Online, every open and resume still refetches and overwrites it.
- **Writes: an outbox of our own.** Offline writes go to an IndexedDB outbox, one entry per date: `{ op: put | delete, input, id?, baseUpdatedAt, status, userId }`. A new write for a date replaces its entry, and a delete of a date never sent removes it. TanStack's paused mutations were rejected: they don't collapse writes per date, and resuming them after a reload needs `setMutationDefaults` for each mutation. `PUT /measurements/by-date/:date` is an idempotent upsert, so replaying an entry is safe. A write goes through the outbox when the device is offline, when the date already has an entry, or when a direct write fails with a network error.
- **Settings offline: info stays, server actions wait, profile edits queue.** The goal and the token list show their cached data offline. Buttons that need the server (set, edit or end the goal, the reminder switch, CSV export and import, create and revoke a token) are disabled while the device is offline. Profile edits (language, units, height, reminder time, visible fields) apply to the cached user at once and wait in a second, one-patch queue (later edits of a field replace earlier ones) that is sent on open, resume and reconnect; a 4xx drops the patch and the server's profile wins.
- **Precache: `vite-plugin-pwa` in `injectManifest` mode.** `workbox-precaching` serves the app shell from a build-generated, hashed manifest; navigations outside `/api`, `/mcp` and `/import-format.md` get the cached shell. `service-worker.ts` keeps its `push` and `notificationclick` handlers, so this amends ADR 0050's "no `fetch` handler and no caching". API responses are not cached by the worker: the app's local store owns the data. A hand-written precache was rejected: it would need its own Vite plugin to list the hashed assets.
- **Conflicts: the server wins when it changed after the offline edit.** Each entry stores the `updatedAt` of the record it was based on (none for a new date, or for a date whose record was not cached). Before sending, the sync reads the date's record; if its `updatedAt` differs from the base, or a record exists where the entry has no base, the entry is not sent and goes to the failed state with the user's values kept, to re-apply or discard. With one user and few devices the read-then-write race is accepted; a conditional write on the API (`expectedUpdatedAt`) is the upgrade path.
- **Expired session: the outbox waits.** A 401 during sync stops it, keeps the outbox and shows sign-in with the number of changes that will sync after it. The same user signing in syncs them; a different user discards them. Only an explicit sign-out clears the outbox. Neither queue syncs nor discards anything until the session check of the current open names the user: a user restored from the device may predate a sign-in as someone else, and requests carry the server's cookie.
- **iOS storage eviction: request persistence, no other fallback.** The app calls `navigator.storage.persist()` on every open; WebKit grants it by heuristics such as being opened as a Home Screen app ([WebKit: Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/)). The session cookie is set by the server, so it is not under the 7-day cap on script-written storage. Eviction loses a cache the server refills, plus any outbox in an app left unused for weeks; that residual risk is accepted.
- **Session offline: only the server ends it.** `getSessionUser` returns null only for a 401; a network error or a 5xx throws and the app keeps the stored `session-user`. The time-zone sync runs only when the session check answers. A cold open with no network and no stored user shows a "No connection" screen with a retry, not sign-in.
- **Pending values show on raw records; server aggregates are marked, not recomputed.** A pending save shows its values in Entry, the 7-day list, the History day and the Trends point; a pending delete stays visible, dimmed, with a mark. Weekly averages keep the server's values and show "Updates when synced" while their week has a pending entry. A pending Trends point is drawn outlined and the trend line is computed without it. Recomputing the aggregates on the client would add a second path for the dashboard math.
- **A new deploy reloads the app once it is safe.** On `controllerchange` (not on the first install) the app reloads, unless a form has unsaved edits or an outbox sync is in flight; then it reloads as soon as neither holds. Waiting for the sync keeps a reload from replaying an entry the server already applied and showing its conflict twice.
- **Entry offline on an uncached date opens blank** with a note that a record may already exist, and the "previous" hints stay empty. The save has no base, so a record found at sync time is a conflict.
- **Sync failures: permanent or transient.** A 4xx other than 401 moves the entry to failed. A network error or a 5xx leaves it pending, to retry on the next reconnect, open or resume. A delete answered with 404 counts as sent.
- **Sign-out with pending changes asks first** and shows how many changes will be lost; it clears the outbox and the persisted cache.

## Consequences

- The installed app opens and logs without a network; changes sync only while the app is open, since iOS has no Background Sync.
- Weekly averages lag a pending change until it syncs; they are marked, not recomputed.
- Two devices editing the same date offline resolve in favor of the server, at the cost of a failed entry the user must re-apply.
- The dev server builds no worker, so offline and push behavior is tried with `vite build` and `vite preview`.
- E2E blocks service workers by default, since a worker answers before `page.route` sees the request; the offline specs opt in.
