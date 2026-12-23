# Project Guidance

Weekilo is a personal, mobile-first tracker for daily bioimpedance records and weekly progress.

- Everything in the repo is English; user-visible app text is English with pt-BR and es translations (ADR 0056).
- Run `nvm use` before any `npm` command; don't start dev servers unless asked.
- `.env.local` and `.env.production` hold real values that exist nowhere else: never delete, move or overwrite them.
- A worktree created with `git worktree add` skips Orca's setup script, so `npm run dev` fails with `no such table: sessions` while tests that mock the API still pass. Run `npm ci` and `CI=1 npm run db:setup` in it before handing it over.
- Every behavior change ships with tests under root `tests/`.
- A user-visible change adds its entry, written as a user outcome, under `Unreleased` in `CHANGELOG.md` in the same pull request.

## Documentation

Human docs are the README, `docs/`, `CHANGELOG.md` and `GLOSSARY.md`. Before creating or updating one, read its neighbors under `docs/` and match their structure and tone. After any change, update every doc that describes the changed behavior, architecture, operation or decision in the same pull request.
