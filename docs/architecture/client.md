# The Client

How the installable web app is built: the PWA, routing, server state, languages and the service worker. Part of the [architecture overview](overview.md).

## Responsibility

Render the signed-in app on a phone: log and edit measurements, show the week against the last, history, trends and settings, and manage this device's reminders. It holds no business data of its own beyond a cache of what the API returned.

## How It Works

- **Screens.** Four tabs (Home, History, Trends, Settings) sit behind a bottom tab bar, and Entry opens full-screen without it ([ADR 0033](../decisions/0033-use-bottom-navigation.md), [UI direction](../product/ui-direction.md)). Routing is client-side; the Worker serves the app's entry page for unknown paths outside the API, so deep links work. The privacy page is public and renders signed in or not; unknown paths show a not-found screen.
- **Entry on iOS.** The form scrolls with the document so iOS scrolls focused fields natively, and the footer hides while the keyboard is open. Tab switches and opening or closing Entry replace the history entry, since the iOS edge swipe follows history. Entry and Goal hold any in-app navigation, Back and Forward included, until unsaved edits are confirmed as discarded, which is why the app uses a React Router data router: `BrowserRouter` can't block one. A Back that leaves the app, a reload or a closed tab isn't held.
- **Server state.** One TanStack Query client caches API data, so screens show cached data while refetching and Entry prefetches the neighbouring days. A save, delete or import invalidates the measurement and dashboard data; logout and account deletion clear the cache ([ADR 0037](../decisions/0037-use-tanstack-query-for-server-state.md)).
- **Offline.** An allow-listed part of that cache is persisted to IndexedDB under a format version, so a cold open shows last-known data at once and the session stays signed in until the server says otherwise (a 401). Offline writes go to an outbox, one entry per date, shown over the cached data as pending and sent when the app is open and online; the server wins a conflict and the user's values stay for re-apply or discard ([ADR 0063](../decisions/0063-offline-first-logging-with-a-persisted-cache-and-an-outbox.md)).
- **Water queue.** Water logs and their Undos made offline go to a second IndexedDB queue that keeps every drink instead of one entry per date, with the outbox's triggers, session rule and error handling. A log made after a network error, before the session is confirmed or behind other pending ones is queued too; an Undo removes a log no request has carried and otherwise queues its delete. The Home card adds pending logs to the server total and marks them ([ADR 0064](../decisions/0064-water-intake-with-pace-reminders.md)). Only the current date's water stays in the persisted cache, and a time zone change refreshes it with the weekly dashboard.
- **Shared rules.** Limits, note normalization, derived values and the week range come from one module shared with the API, and request and response shapes from shared contracts, so the form and the server cannot drift. The weekly variation is decided in the client ([ADR 0039](../decisions/0039-compute-weekly-variation-in-the-ui.md)).
- **Design system.** Tailwind with shadcn/ui on Radix primitives; colors are tokens that also feed the Tailwind theme ([ADR 0051](../decisions/0051-adopt-tailwind-and-shadcn-ui-design-system.md)); which component and gap to use is in the [design system](../product/design-system.md). The theme preference (system, light or dark) is stored in the browser and applied before first paint to avoid a flash.
- **Languages.** Every user-visible string comes from a catalog per language, shared with the Worker for the notifications' text, with English as source and fallback. The account's language wins once signed in; before that the stored choice, then the browser's language, then English. Numbers and dates format for that language, and API errors are shown from the catalog by their code. A check keeps the catalogs in step ([ADR 0056](../decisions/0056-english-base-language-with-pt-br-and-es-translations.md)).
- **Source layout.** How the client's source is organised and named is decided in [ADR 0059](../decisions/0059-web-source-layout-and-conventions.md) and [ADR 0061](../decisions/0061-web-route-folder-layout.md).

### The service worker

The service worker precaches the app shell from a build-generated, hashed manifest (`vite-plugin-pwa` in `injectManifest` mode), so the installed app opens offline; navigations outside `/api`, `/mcp` and `/import-format.md` get the cached shell. It does not cache API responses. It also shows the push notifications: the daily reminder badges the app icon and opens Entry when tapped, and the [water reminder](water-reminder.md) and the [weekly summary](weekly-summary.md) open Home. A new version takes over at once, and the app then reloads itself once no form sheet is open, neither Entry nor Goal has unsaved edits and no outbox or Water queue sync is running. The dev server builds no worker; try it with `vite build` and `vite preview`. Home clears the badge and the notification once today is logged. Settings registers this device's push subscription ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md), [ADR 0063](../decisions/0063-offline-first-logging-with-a-persisted-cache-and-an-outbox.md), [daily reminder](daily-reminder.md)).

## Failure Modes

| Failure                                        | What handles it                                                                                                                                                      |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The API is unreachable                         | Screens keep showing the last-known data; measurement and Water writes are queued and sent when the app is open and online                                           |
| A write is refused (4xx) or conflicts          | The change moves to a failed state: a measurement keeps the user's values to re-apply or discard, a Water log can be discarded; a network error or 5xx stays pending |
| Cold open offline with no stored user          | A "No connection" screen with a retry, not sign-in                                                                                                                   |
| A refetch lands while the user is editing      | The form resets from fresh data only while it has no edits                                                                                                           |
| A session expires mid-use                      | The next request answers 401 and the app shows the login screen, which counts the queued changes that sync after sign-in                                             |
| A new deploy changes the API under an open app | The app reloads itself once no form sheet is open, neither Entry nor Goal has unsaved edits and no sync is running                                                   |
| Push is unsupported or denied                  | The reminder switches are disabled or off with a line explaining why; logging is unaffected                                                                          |

## Known Limits

- Queued changes sync only while the app is open: iOS has no Background Sync. An iOS app left unused for weeks can lose unsynced queues to storage eviction.
- Weekly averages come from the server, so they lag a pending change and say so. CSV import and export, goal editing, container edits, turning Water on for the first time and sign-in need a connection.
- On iOS, push works only in the installed app.
- The interface is designed for a phone; desktop is consistent with it, not optimised (a wide-screen layout is decided in [ADR 0074](../decisions/0074-give-wide-screens-their-own-layout.md) and not built yet).
