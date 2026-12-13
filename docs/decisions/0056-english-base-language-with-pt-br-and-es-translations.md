---
status: Accepted
area: web
amends: ["0022", "0038", "0043", "0048"]
---

# 0056 — English Base Language with pt-BR and es Translations

## Status

Accepted

Amends [0022 — Decide V1 UI Direction](./0022-decide-v1-ui-direction.md), [0038 — Use react-day-picker for the Registration Calendar](./0038-use-react-day-picker-for-registration-calendar.md), [0043 — Import CSV by Column Name with a Validated Preview](./0043-import-csv-by-column-name-with-validated-preview.md) and [0048 — Read-only MCP Server Authorized by Personal Tokens](./0048-read-only-mcp-server-authorized-by-personal-tokens.md): app text is no longer pt-BR only, the day picker follows the UI language, API errors carry stable codes, and MCP text is English.

## Context

BodyLog is multi-user (ADR 0044), but everything a user sees is hardcoded Brazilian Portuguese: about 275 strings inline across the web files, pt-BR messages and actions from the API error and validation tables shown verbatim by the web, pt-BR MCP text, and number and date formatting fixed to `pt-BR`. Web routes are Portuguese (`/historico`, `/tendencias`, `/ajustes`, `/registro?data=`, `/privacidade`) while the rest of the repo is English. Someone who doesn't read Portuguese can't use the app. The same approach was taken in the sibling project's ADR 0044, which this ADR mirrors where it fits.

## Decision

- **English is the base language everywhere.** Code, routes, screen names in docs, API messages, MCP and import docs are English. User-visible app text is English with Brazilian Portuguese (`pt-BR`) and neutral Spanish (`es`) translations. Languages beyond these three, RTL and translating user content (notes) are out of scope.
- **Key-based catalog, English as source and fallback.** One flat JSON catalog per language (`en.json`, `pt-BR.json`, `es.json`) with `{param}` placeholders. A hand-written `LanguageProvider` exposes `t()`, and keys are typed as `keyof typeof en`, so an unknown key fails typecheck. Plurals use `Intl.PluralRules` with `_one`/`_other` keys only where a string needs them. A missing translation falls back to English, and an unsupported device language resolves to `en`.
- **No i18n library.** The Web Push service worker (ADR 0050) renders text without a build step and must share the same catalogs, which a React-bound library can't do; the provider, `t()` and plural handling are a few dozen lines on top of `Intl`. Catalogs are bundled unless the service worker needs them fetched.
- **`check-i18n` keeps catalogs in step.** A script compares `pt-BR.json` and `es.json` against `en.json` for missing or extra keys, empty values and placeholder mismatches, and runs in lint-staged and CI, so translations can't drift.
- **Language is an account preference.** `users.language` (`en` | `pt-BR` | `es`, NOT NULL) is read from `/api/auth/session` and changed through `PATCH /api/me`, so every device of an account shows the same language. Before sign-in the language comes from `localStorage`, then `navigator.language` (prefix match, so `pt-PT` resolves to `pt-BR` and `es-MX` to `es`), then `en`. The sign-in start carries the resolved language so a new account is created with it, existing accounts are migrated to `pt-BR`, and after sign-in the server value wins.
- **Formatting follows the UI language through `Intl`.** `en` follows `en-US` (`72.4`, `MM/DD/YYYY`); `pt-BR` and `es` use `72,4` and `DD/MM/YYYY`. The typed date input follows the same pattern and `react-day-picker` gets the matching locale, replacing the fixed `pt-BR` locale of ADR 0038. Month and weekday names come from `Intl`, not hand-written arrays.
- **API errors carry stable codes.** Each error has a `code` (SCREAMING_SNAKE) and `params` where useful (CSV row errors: `row`, `field`, `value`). `message` and `action` become English developer text, and the web translates by `code`, with a generic translated fallback for unknown codes. This closes the deferral in ADR 0043 ("stable error codes are added when the app gets i18n"), and API tests assert codes instead of message text.
- **LLM-facing text is English only and not translated.** MCP server, tool, resource and prompt titles and descriptions, tool errors (an invalid date is still a tool result with `isError`, now with an English message), `/import-format.md` and `domain/import-agent-prompt.ts`. This replaces the pt-BR MCP text of ADR 0048; identifiers stay as they are.
- **English routes and screen names.** Web routes become `/history`, `/trends`, `/settings`, `/privacy` and `/entry?date=`, with no redirects from the old paths. Docs, GLOSSARY and agent instructions call the screens Home, History, Trends, Entry and Settings, and GLOSSARY records each pt-BR label next to the English name. Docs and code catch up in order: routes and screen names first, then API error codes, then MCP and import docs, then the catalog foundation and screen extraction, then Spanish and CSV aliases. Until the routes step lands, docs keep the Portuguese route and screen names the code still uses. The language and unit rules in AGENTS.md, FR-013 and `docs/product/ui-direction.md` state the target from this ADR on, while code catches up in the order above.
- **CSV.** Export headers stay canonical English in kg and cm. Import keeps its pt aliases, gains Spanish ones, and keeps accepting a decimal comma (ADR 0043). There is no lb/in import.
- **Settings.** A "Language & units" section has three rows (language, weight, lengths), each opening a single-choice sheet; languages are listed by their own names (English, Português (Brasil), Español). Weight and length units are decided in ADR 0057.
- **Rejected.** An i18n library (`react-i18next`, `react-intl`, Lingui): none reaches the service worker without a build step, and a flat catalog with typed keys covers three languages. Deriving the language only from the device: it can't follow an account across devices. Redirects from the old Portuguese routes: the app is installed as a PWA from one origin and the old paths are not linked from elsewhere.

## Consequences

- A new user opens the app in their device language, and a user on several devices sees the same language everywhere.
- Every user-visible string goes through the catalog, so new copy is born in `en.json` and a missing translation fails CI instead of showing a key.
- Screens not yet extracted stay in pt-BR between pull requests, which is acceptable because production deploys only on a release.
- E2E runs in English (Playwright's default `en-US`) with one smoke test per language, so its pt-BR selectors are rewritten as each screen is extracted.
- Bookmarks of the old Portuguese paths stop working.
