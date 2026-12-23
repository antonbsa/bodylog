---
status: Accepted
area: product
amended-by: ["0070"]
---

# 0069 — Rename the App to Weekilo

## Status

Accepted

## Context

The app was called BodyLog. Several body and weight trackers in the App Store and Google Play already use that exact name for nearly the same purpose. This app is not sold, but its owner does not want to share a name with look-alike products.

## Decision

- **The app is called Weekilo**, with the tagline "Your body's story, week by week". The name joins "week" and "kilo", the weekly comparison and the one required reading, and searches of both stores found no app using it in 2026-12.
- **Production moves to `weekilo.antonbsa.dev`**, served by the same Worker and database. The old address keeps answering during the move, so an installed app can sync before it is replaced.
- **Internal identifiers keep the `bodylog` prefix:** the session and OAuth cookies, the localStorage and IndexedDB keys, the Workers, the D1 databases and the backup files. Renaming the session cookie signs people out and renaming the storage keys drops offline changes that have not synced; renaming the Cloudflare resources means recreating them and their secrets. None of them shows in the app.
- **Accepted ADRs and past changelog entries keep the old name**, as the record of their time.

Also considered: Kilotale, Weekover and Sevenscale, all unused in the stores too.

## Consequences

- An installed app belongs to its address, so each person installs it again from the new one, signs in and turns reminders back on. Reminders left on in the old app arrive twice.
- The code mixes two names on purpose; a `bodylog` identifier is not a leftover to clean up.
- MCP clients have to point at the new address before the old one starts redirecting. Personal API tokens stay valid.
