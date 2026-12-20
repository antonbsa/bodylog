# The Client

How the installable web app is built: the PWA, routing, server state, languages and the service worker. Part of the [architecture overview](overview.md).

## Responsibility

Render the signed-in app on a phone: log and edit measurements, show the week against the last, history, trends and settings, and manage this device's reminder. It holds no business data of its own beyond a cache of what the API returned.

## How It Works

- **Screens.** Four tabs (Home, History, Trends, Settings) sit behind a bottom tab bar, and Entry opens full-screen without it ([ADR 0033](../decisions/0033-use-bottom-navigation.md), [UI direction](../product/ui-direction.md)). Routing is client-side; the Worker serves the app's entry page for unknown paths outside the API, so deep links work. The privacy page is public and renders signed in or not; unknown paths show a not-found screen.
- **Entry on iOS.** The form scrolls with the document so iOS scrolls focused fields natively, and the footer hides while the keyboard is open. Tab switches and opening or closing Entry replace the history entry, since the iOS edge swipe follows history.
- **Server state.** One TanStack Query client caches API data, so screens show cached data while refetching and Entry prefetches the neighbouring days. A save, delete or import invalidates the measurement and dashboard data; logout clears the cache ([ADR 0037](../decisions/0037-use-tanstack-query-for-server-state.md)).
- **Shared rules.** Limits, note normalization, derived values and the week range come from one module shared with the API, and request and response shapes from shared contracts, so the form and the server cannot drift. The weekly variation is decided in the client ([ADR 0039](../decisions/0039-compute-weekly-variation-in-the-ui.md)).
- **Design system.** Tailwind with shadcn/ui on Radix primitives; colors are tokens that also feed the Tailwind theme ([ADR 0051](../decisions/0051-adopt-tailwind-and-shadcn-ui-design-system.md)). The theme preference (system, light or dark) is stored in the browser and applied before first paint to avoid a flash.
- **Languages.** Every user-visible string comes from a catalog per language, with English as source and fallback. The account's language wins once signed in; before that the stored choice, then the browser's language, then English. Numbers and dates format for that language, and API errors are shown from the catalog by their code. A check keeps the catalogs in step ([ADR 0056](../decisions/0056-english-base-language-with-pt-br-and-es-translations.md)).
- **Source layout.** How the client's source is organised and named is decided in [ADR 0059](../decisions/0059-web-source-layout-and-conventions.md) and [ADR 0061](../decisions/0061-web-route-folder-layout.md).

### The service worker

The service worker exists only for the reminder: it shows a push notification, badges the app icon, and opens Entry when tapped. It has no fetch handler and caches nothing, so it never sits between the app and the network, and a new version takes over at once. Home clears the badge and the notification once today is logged. Settings registers this device's push subscription ([ADR 0050](../decisions/0050-daily-logging-reminder-via-web-push.md), [daily reminder](daily-reminder.md)).

## Failure Modes

| Failure                                        | What handles it                                                                                                                     |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| The API is unreachable or a write fails        | Screens show an error state with the translated message for the error code; nothing is queued, so an offline write fails right away |
| A refetch lands while the user is editing      | The form resets from fresh data only while it has no edits                                                                          |
| A session expires mid-use                      | The next request answers 401 and the app shows the login screen                                                                     |
| A new deploy changes the API under an open app | The next request may fail until the app reloads, since nothing is cached                                                            |
| Push is unsupported or denied                  | The reminder switch is disabled or off with a line explaining why; logging is unaffected                                            |

## Known Limits

- The app does not work offline; offline-first logging is intended and pending [#157](https://github.com/antonbsa/bodylog/issues/157) ([ADR 0029](../decisions/0029-include-offline-first-logging-v2.md)).
- On iOS, push works only in the installed app.
- The interface is designed for a phone; desktop is consistent with it, not optimised ([ADR 0003](../decisions/0003-defer-desktop-optimized-dashboard.md)).
