---
status: Accepted
area: delivery
amends: ["0041"]
---

# 0062 — Keep a Changelog File and Use It for Release Notes

## Status

Accepted

## Context

ADR 0041 left release notes to GitHub's generated PR list and said there is no CHANGELOG file. The PR list reads as commit subjects, so each release body had a hand-written Added/Changed/Fixed section above it for users, and that section lived only on GitHub.

## Decision

- **`CHANGELOG.md` at the root** follows Keep a Changelog, with entries written as user outcomes.
- **Unreleased is kept in step per pull request.** A PR with user-visible behavior adds its entry under `Unreleased`; the file is never filled in bulk at release time, when the reason for each change is already forgotten.
- **A release renames `Unreleased`** to the version and date, and that section is the user-facing part of the release body, above the generated PR list.

## Consequences

- The "no CHANGELOG file" part of 0041 no longer holds; the tag stays the version of record and the generated notes stay.
- The changelog is a second place that lists a release, so the runbook makes the release body copy it instead of re-writing it.
