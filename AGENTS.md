# Project Guidance

BodyLog is a personal, mobile-first tracker for daily bioimpedance records and weekly progress.

- Everything in the repo is English; user-visible app text is English with pt-BR and es translations (ADR 0056).
- Run `nvm use` before any `npm` command; don't start dev servers unless asked.
- `.env.local` and `.env.production` hold real values that exist nowhere else: never delete, move or overwrite them.
- Every behavior change ships with tests under root `tests/`.
- A user-visible change adds its entry, written as a user outcome, under `Unreleased` in `CHANGELOG.md` in the same pull request.

## Documentation

Human docs (README, `docs/`, `CHANGELOG.md`, `GLOSSARY.md`) follow the standard in the private `antonbsa/templates` repo, read with `gh api repos/antonbsa/templates/contents/documentation/README.md -H "Accept: application/vnd.github.raw"`. Read it before creating, updating or auditing them, and read a page's spec before writing that page. After any change, check its "Which Pages A Change Updates" table and update the listed docs in the same pull request. This project is in the Full tier.
