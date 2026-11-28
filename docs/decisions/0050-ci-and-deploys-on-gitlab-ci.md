---
status: Accepted
area: delivery
amends: ["0041", "0042"]
---

# 0050 — CI and Deploys on GitLab CI

## Status

Accepted

## Context

Since 2026-11-28 the owner's GitHub account is flagged: GitHub cancels every Actions job with "owner marked spammy", so no PR check, preview deploy, production deploy or D1 backup runs, and the repository is hidden from everyone else. Git over SSH and the authenticated API (issues, PRs, merges, releases) still work for the owner, and the flag is expected to last a long time.

Three ways out were weighed. Moving the whole project (issues, PRs, agent skills built on `gh`) to another forge costs the most and is the hardest to undo. Running the GitHub workflows locally with `act` needs no new account but runs nothing unattended, so the daily backup would depend on the owner's machine being on. Keeping GitHub for code, issues and PRs and running only the pipelines on GitLab CI restores unattended checks, deploys and backups for the price of one remote and one pipeline file, and the same recipe applies to the owner's other repositories.

## Decision

- GitHub stays the home of the code, issues and PRs. GitLab (`gitlab.com/antonbzsa/bodylog`, private) receives the same branches and tags and runs `.gitlab-ci.yml`; `.github/workflows/` is removed so a restored Actions can't deploy the same commit twice.
- `origin` gets two push URLs, GitHub and GitLab, so every push reaches both. A PR merged on GitHub reaches GitLab only when `main` is pushed again from a local clone.
- Every branch push runs `quality` (lint, format, typecheck, build, docs links) and `tests` (unit, e2e, real-API e2e). A push to `main` deploys preview; a merge commit from a GitHub PR skips the checks its branch already passed, as ADR 0041's preview workflow did.
- Production deploys when a `vMAJOR.MINOR.PATCH` tag is pushed, replacing ADR 0041's published GitHub release as the trigger. The GitHub release stays optional and carries only the generated notes.
- The daily backup (ADR 0042) is a GitLab pipeline schedule on `main` with the same steps.
- Secrets are GitLab CI/CD variables, masked and protected, so only the protected `main` branch and `v*` tags can read them.

## Consequences

- PR pages on GitHub show no checks: review reads the branch's pipeline on GitLab before merging.
- The free tier's monthly compute minutes are shared by every project in the namespace; a project runner on the owner's hardware lifts that limit.
- Pushing a release tag is now the production deploy, so agents never push `v*` tags (enforced in `.claude/hooks/guard-bash.mjs`).
- Leaving GitLab once Actions works again means restoring `.github/workflows/` from history and amending this decision.
