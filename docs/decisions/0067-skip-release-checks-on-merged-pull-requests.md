---
status: Superseded
area: delivery
amends: ["0041"]
superseded-by: ["0068"]
---

# 0067 — Skip Release Checks on Merged Pull Requests

## Status

Superseded by [0068 — Check Main After Each Merge and Release from Green](./0068-check-main-after-each-merge-and-release-from-green.md)

## Context

ADR 0041 made every release re-run all checks on the tagged commit, because a release can tag any commit. In practice releases tag a pull request's merge commit, whose code had passed the same checks minutes before, so the repeat cost 3 to 4 minutes and exposed the deploy to flaky tests.

The repeat did cover one gap: `main` accepted a pull request whose branch was behind, so two that passed separately could land in a combination no run had tested.

## Decision

- **Branches must be up to date to merge.** The `protect-main` ruleset requires the status checks on a branch that contains the latest `main`, so the checks run on what the merge produces.
- **A release skips the checks only when its commit is what merging a pull request into `main` produced.** Any other commit, such as one from inside a pull request, runs them all before deploying. Preview uses the same test, in `.github/workflows/check-pr-origin.yaml`.
- **The secrets check, the Time Travel bookmark and the migrations always run**, since they depend on production and not on the code.

## Consequences

- When another pull request merges first, an open one has to be updated and its checks run again.
- The skip is only as safe as the ruleset: a check that is not required there, or a relaxed up-to-date rule, lets unchecked code reach production.
- Releases no longer give the end-to-end tests an extra run, so a flaky test shows up only in pull requests.
