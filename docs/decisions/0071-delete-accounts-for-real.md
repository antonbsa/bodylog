---
status: Accepted
area: product
---

# 0071 — Delete Accounts for Real

## Status

Accepted

## Context

Deleting an account meant emailing the owner. Self-service deletion raises the question of what the server keeps: a common recommendation is to mark the user as deleted or move them to a separate table, in case the data is needed for support, an audit or a legal claim.

Weekilo holds weight, pain, illness and alcohol, which are or can reveal health data, sensitive under the LGPD (art. 5, II). The law has personal data eliminated once its processing ends, with narrow exceptions (art. 16), and the Marco Civil da Internet gives the user the definitive removal of the data given to an application (art. 7, X). The app has no payments, invoices or other record it is obliged to keep, and the privacy policy already promised to delete everything.

## Decision

- **Deletion is immediate and complete.** `DELETE /api/me` deletes the `users` row, and the schema's cascades remove everything the account owns, so its sessions and API tokens stop working everywhere at once. No copy, tombstone or grace period stays in the database.
- **Copies expire on their own.** The encrypted daily dumps and D1 Time Travel keep the data for up to 30 days. Backups are not edited; a point-in-time restore removes again the accounts deleted since the restore point.
- **Two steps guard against accidents.** Settings opens a screen that says what is lost and points to the CSV export, and its button asks for confirmation.
- **Signing in again starts over.** The same GitHub or Google account gets a new, empty account.

## Consequences

- A deletion can't be undone, and support can't recover the account; the CSV export is the only copy the user keeps, and it holds measurements only.
- Restoring the off-site dump can bring back an account deleted in the hours since that dump, since nothing records the deletion.
- Alternatives not taken: a soft-delete flag or a table of deleted users (still processing the same sensitive data, with no purpose that justifies it), a grace period (needs a scheduled purge and a half-deleted state), and typing a word to confirm (a form for a task the two steps already guard).
- If the app starts charging or a company runs it, legal retention applies to specific records, such as invoices or access logs, and needs its own decision.
