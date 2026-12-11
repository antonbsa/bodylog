---
status: Accepted
area: platform
amends: ["0045"]
---

# 0060 — Drizzle for D1 Queries and Generated Migrations

## Status

Accepted

## Context

The repositories used raw D1 prepared SQL, and the database's shape was written by hand in two layers: the SQL migrations in `infra/migrations/` and, inside each repository, the row types and column lists. In `measurements.ts` the measurement columns appeared five times (the row type, the `SELECT` list, the `INSERT`, the `UPDATE` and the importable fields), and every repository mapped snake_case rows to camelCase by hand. A mismatch between a column list and its bindings only failed at runtime, and the schema changes often: 8 migrations in the three weeks up to 2026-12-08, 5 of them on measurements.

## Decision

- **Drizzle ORM over D1.** `apps/api/src/db/schema.ts` is the only hand-written definition of the database, with `casing: "snake_case"` so properties are camelCase and columns snake_case. Repositories take row types from it (`$inferSelect`) and build their queries with Drizzle.
- **drizzle-kit generates the migrations.** `npm run db:generate -- --name <snake_case_name>` diffs `schema.ts` against the latest snapshot and writes `infra/migrations/<YYYYMMDDHHMMSS>_<name>.sql` (`--prefix timestamp`, so ADR 0045's naming holds). `npm run db:check` validates the journal and snapshots. Wrangler still applies the `.sql` files; drizzle-kit's `meta/` (journal and snapshots) sits beside them and is ignored by wrangler.
- **The baseline is tagged with the newest hand-written migration.** `infra/migrations/meta/` starts with one journal entry tagged `20261208010950_create_measurement_joint_pain` and a snapshot of the schema as it stood, so the first generated migration diffs against it, and no `.sql` file is added, renamed or re-applied for the baseline.
- **`sql` templates for what Drizzle can't express cleanly**: the joint-pain `INSERT … SELECT … ON CONFLICT`, the token-limit conditional insert, `rowid` tie-breaks, `COLLATE NOCASE` and `COALESCE`. They reference tables and columns through the schema objects and keep their exact semantics.
- **Queries stay under `apps/api/src/db/`.** ESLint restricts `drizzle-orm` imports to that directory, replacing the rule that matched `.prepare(` calls, so the planned move to Postgres still touches only the repositories.
- **Two unit tests guard the schema.** `tests/api/schema.test.ts` checks that the SQL generated from `schema.ts` builds the same database as the migrations (columns, keys, indexes, `CHECK`), and that `schema.ts` has no change left to generate against the latest snapshot.

## Consequences

- Adding a column is one edit in `schema.ts` plus a generate run; a schema change without its migration fails the unit suite.
- The journal is a shared file: parallel branches that each generate a migration both edit `meta/_journal.json`, and git reports a conflict where ADR 0045 alone had none. After rebasing, delete the branch's generated `.sql` and snapshot, restore the journal from `main`, and generate again.
- drizzle-kit may emit table recreation for some SQLite changes, so read the generated SQL before applying it.
- The bundle gains the `drizzle-orm` runtime; drizzle-kit is a development dependency only.
- Drizzle 1.0 is still a release candidate and drops the journal and flat-file layout that wrangler's `migrations_dir` needs, so the dependencies stay on `drizzle-orm` 0.45 and `drizzle-kit` 0.31.
- Alternatives not taken: raw SQL driven by one field-to-column map, which keeps the hand-written migrations as a second definition and leaves query building to us; and Drizzle for queries only with hand-written migrations, which leaves two definitions of the database to keep in step.
