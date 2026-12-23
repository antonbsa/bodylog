# Cut A Release

Use this page to ship `main` to production: publishing a GitHub release starts the production deploy. Releases are tagged `vMAJOR.MINOR.PATCH`; the tag is the version of record, the `package.json` versions are not bumped, and [`CHANGELOG.md`](../../CHANGELOG.md) lists what each release changed for users ([ADR 0062](../decisions/0062-keep-a-changelog-file-and-use-it-for-release-notes.md)). How the pipeline works is in [Delivery](../architecture/delivery.md).

## Prerequisites

- The `main` commit to ship deployed to preview and works there, and its `Main checks` run is green (`gh run list --workflow main-checks.yaml`).
- `gh` authenticated with permission to create releases.
- The changelog's `Unreleased` section holds an entry for every user-visible change since the last release; each user-visible pull request adds its own.

## Steps

1. Pick the next version: patch for fixes only, minor for new behavior or a migration.
2. In `CHANGELOG.md`, rename `Unreleased` to the version and today's date, re-add an empty `Unreleased` heading above it and update the compare links at the bottom. Only rename: fix any entry that is missing or reads as a commit subject. Merge that change to `main` before tagging.
3. Draft the release on that commit, with notes generated from the merged pull requests (`<version>` is such as `v0.6.0`).

   ```sh
   gh release create <version> --target <commit-sha> --generate-notes --draft
   ```

4. Review the draft on GitHub: the notes follow the categories in `.github/release.yml`, and pull requests labeled `skip-changelog` are left out. Paste the changelog section above the generated list and call out any migration.
5. Publish the release. This starts the production deploy.

## Check

The `Deploy release` run succeeds (`gh run list --workflow deploy-release.yaml`), its summary shows the "D1 bookmark before migrations", and `https://weekilo.antonbsa.dev` serves the new behavior.

## When It Fails

| Symptom                                        | Cause                                              | Fix                                                                                                                                                                                                                   |
| ---------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The deploy stops at `Check production secrets` | A required Worker secret is missing in production  | The log names it; set it ([Set an environment's secrets](set-secrets.md)) and re-run the failed job.                                                                                                                  |
| The deploy stops at the checks                 | The tagged commit fails a check                    | If a flaky test failed on `main`, re-run it (`gh run rerun <main-checks-run-id> --failed`) and, once green, re-run the failed release job. Otherwise fix on `main`, then publish a new release; the tag is not moved. |
| The migration step fails                       | A migration doesn't work against production's data | Nothing is deployed. Fix forward in a new release; if data changed, [Undo a bad migration](undo-a-bad-migration.md).                                                                                                  |
| The release deployed and is wrong              | A bug in the shipped code                          | [Incident](incident.md), step 1.                                                                                                                                                                                      |
