# Delivery

How a change reaches users and how the data is kept safe: checks, preview and production deploys, migrations and backups. Part of the [architecture overview](overview.md). The runbooks are in [Cut a release](../operations/cut-a-release.md), [Incident](../operations/incident.md) and the other pages under [operations](../README.md#operate).

## Responsibility

Turn a merged change into a running Worker without a manual step, make production change only on a deliberate release, and keep a copy of the data outside the provider that holds it.

## How It Works

- **Checks.** Every pull request runs lint and formatting, typechecking, the web build, the documentation link check, the translation catalogs check and the automated tests (unit, and end-to-end against a mocked and a real API). Draft pull requests skip them, and a docs-only change skips the test jobs. A new push to the same pull request cancels the superseded run. A pull request may merge from a branch behind `main`, so every check runs again on `main` after each merge ([ADR 0068](../decisions/0068-check-main-after-each-merge-and-release-from-green.md)).
- **Two environments.** Preview and production are separate Workers, each with its own D1 database, secrets and OAuth apps ([ADR 0041](../decisions/0041-release-gated-production-deploys-with-a-preview-environment.md)). Each Worker serves the API and the built client on one origin ([ADR 0040](../decisions/0040-serve-the-web-app-from-the-api-worker.md)).

```mermaid
flowchart LR
    pr[Pull request] -->|checks| main[main]
    main -->|merge| chk[Checks on main]
    main -->|merge| prev[Preview deploy]
    main -->|owner publishes a release| rel[Production deploy]
    prev --> m1[Check secrets, apply migrations, deploy]
    chk -->|green commit| rel
    rel --> m2[Check secrets, record a Time Travel bookmark, apply migrations, deploy]
```

- **Preview** deploys on every merge to `main`. It does not wait for the checks running on `main` alongside it.
- **Production** deploys when a GitHub release is published. If the tagged commit passed the checks on `main`, it goes straight on; if they failed, the deploy stops; if they are still running, it waits; if there is no result, it runs them first. Then the pipeline checks the secrets, records a database bookmark in its summary, applies pending migrations and deploys. Migrations are generated from the schema and applied by the pipeline in each environment ([ADR 0060](../decisions/0060-drizzle-for-d1-queries-and-generated-migrations.md), [ADR 0045](../decisions/0045-timestamp-prefixed-d1-migrations.md)).
- **A deploy never half-runs.** A failed check, a missing secret or a failed migration stops the job before the deploy; deploys of one environment queue and are never cancelled mid-run.

### Backups

- A scheduled workflow exports production every day at 06:17 UTC (03:17 in São Paulo; it can also be dispatched by hand, and runs never overlap), imports the dump into a throwaway database to prove it is not empty, encrypts it to a public key and uploads it to a private Backblaze bucket, which deletes each dump after 30 days ([ADR 0042](../decisions/0042-scheduled-encrypted-d1-exports-to-backblaze-b2.md)).
- Two recovery objectives follow: a bad write or migration recovers to the minute with D1 Time Travel, and losing the database or the Cloudflare account recovers to at most 24 hours back. Preview is not backed up.
- Users have a third copy of their own: the CSV export.

## Failure Modes

| Failure                                         | What handles it                                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| A check fails on a pull request                 | The merge is blocked                                                                            |
| Two pull requests pass apart and break together | The checks on `main` fail and GitHub emails whoever merged; a release of that commit is blocked |
| A secret is missing in an environment           | The secret check fails the deploy before any migration                                          |
| A migration fails or damages data               | The deploy stops; production is rolled back with the bookmark recorded before migrating         |
| The backup export, verification or upload fails | The run fails and GitHub emails the owner; the previous dumps stay in the bucket                |
| The backup cap on the bucket is hit             | The upload is refused instead of billed, which fails the run                                    |
| A bad release                                   | A new release on a fixed commit; the next release re-applies every migration the database lacks |

## Known Limits

- Preview can run a commit whose checks on `main` fail, until the fix merges.
- Production moves only when the owner publishes a release, which is intended friction for one maintainer.
- A migration must work against the data already in each database, because CI applies it in both environments.
- The export makes the database briefly unavailable, so it runs at night in the owner's time zone.
- A restore from the off-site copy loses up to 24 hours; the encrypted dump is safe only while its private key is, and the key exists only in the owner's password manager.
- Preview's data is disposable and used to rehearse restores every few months; a rehearsal drops it again afterwards, because preview is public and a production copy there would keep credentials revoked since.
- A restore brings back sessions and API tokens deleted since the restore point, since revocation is a hard delete; the runbooks remove them again, or all of them after an off-site restore. Deleted accounts come back too: a point-in-time restore removes them again, but nothing records the ones deleted since an off-site dump.
