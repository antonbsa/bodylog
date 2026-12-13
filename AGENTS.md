# Project Guidance

BodyLog is a personal, mobile-first tracker for daily bioimpedance records and weekly progress.

- Everything in the repo is English; user-visible app text is English with pt-BR and es translations (ADR 0056).
- Run `nvm use` before any `npm` command; don't start dev servers unless asked.
- `.env.local` and `.env.production` hold real values that exist nowhere else: never delete, move or overwrite them.
- Every behavior change ships with tests under root `tests/`.
