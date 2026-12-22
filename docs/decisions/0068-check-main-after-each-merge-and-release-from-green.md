---
status: Accepted
area: delivery
supersedes: ["0067"]
amends: ["0041"]
---

# 0068 — Check Main After Each Merge and Release from Green

## Status

Accepted

## Context

ADR 0067 let a release skip the checks by requiring every branch to be up to date before merging. Several pull requests are often open at once, so each merge made the others update their branch and wait for the whole CI again.

Testing the combination needs one run per merge, not one per open pull request. A merge queue does that before the merge, but GitHub offers it only to repositories owned by an organization, and a third-party queue is one more service to run. Google describes the other common answer: test each commit after it lands and cut releases from the latest green one ([Software Engineering at Google, Continuous Integration](https://abseil.io/resources/swe-book/html/ch23.html)).

## Decision

- **A branch may be behind `main` when it merges.** The `protect-main` ruleset still requires every check to pass on the pull request.
- **Every push to `main` runs all the checks**, in `.github/workflows/main-checks.yaml`. Preview deploys alongside without waiting for them.
- **A release follows the tagged commit's result on `main`.** Green deploys, red blocks, a run in progress is waited for, and a commit with no result or a cancelled run is checked before deploying.
- **The secrets check, the Time Travel bookmark and the migrations always run**, since they depend on production and not on the code.

## Consequences

- Two pull requests that pass apart can break `main` together. That shows a few minutes after the merge and never reaches production, but preview runs the broken commit until the fix.
- A flaky test on `main` blocks a release of that commit until the failed job is re-run.
- If `main` starts breaking often, a merge queue is the next step.
