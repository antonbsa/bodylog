---
status: Accepted
area: product
amends: ["0069"]
---

# 0070 — Use the Weekilo Name for Internal Identifiers

## Status

Accepted

## Context

ADR 0069 renamed the app but kept the `bodylog` prefix on cookies, browser storage, Workers, databases and backup files, to avoid a sign-out, lost offline changes and recreated Cloudflare resources. That left two names for one app in the code, the consoles and the runbooks for good, to save a cost that is paid once.

## Decision

- **Everything current is named Weekilo:** the cookies, the localStorage and IndexedDB keys, the Workers, the D1 databases, the backup files and their bucket. This replaces the internal-identifiers rule of 0069.
- **Nothing reads the old names.** There is no fallback or migration of old browser keys, which would keep the old name in the code.
- **Workers are renamed in place** through the Cloudflare API, which keeps their secrets and bindings. D1 has no rename, so each database is copied into a new one.
- **`bodylog.antonbsa.dev` is switched off** once production has moved, with no redirect.
- **The record of the past stays as written:** accepted ADRs, past changelog entries, the project history and the redesign prototype.

## Consequences

- Everyone signs in once more, device preferences return to their defaults, and offline changes that have not synced before the update are lost.
- The preview Worker has a new `workers.dev` address, so its OAuth callbacks change with it.
- A new database starts without Time Travel history, so the old one is kept until the new one has a history worth relying on.
- Dumps made before the move keep their `bodylog-prod-` name until the 30-day retention drops them.
- An app still installed from the old address stops working, and MCP clients pointing there have to use the new one.
- A `bodylog` identifier outside those records is now a leftover to clean up.
