# Web Guidance

The React app in `apps/web/src`. Text and formatting follow ADR 0056. Before UI work, read `docs/product/design-system.md`: which component to use for each case and which gap goes between blocks.

## Rules no check enforces

- All user-visible text goes through `t()` from `useLanguage()`, including `aria-label`, `placeholder`, `title` and toasts. A literal string compiles, lints and passes tests that run in the same language, then shows up untranslated for another account.
- A new string is born in `en.json` and gets the same key in `pt-BR.json` and `es.json` in the same change, with the same `{param}` names. Plurals are `<key>_one` and `<key>_other`, asked for as `<key>` with a numeric `count`.
- Numbers and dates come from `lib/number-format.ts` and `lib/date-format.ts`, which take the language first. `toFixed`, `toLocaleString` and hand-written month or weekday names format for one locale only.
- An API error is shown through `formatApiErrorMessage(language, error)`, never by its `message`. A new `ErrorCode` needs `error.<CODE>.message` and `error.<CODE>.action` in all three catalogs.
- Feedback the user must see after leaving the screen goes in the `useMutation` options, not in the callbacks of `mutate(input, { onError })`: TanStack Query skips those once the component unmounts, so the error vanishes. Tests that stay on the screen pass; test it by navigating away before the response.

## Verify

- `npm run check-i18n` fails on a key a catalog lacks or has extra, an empty value or different `{param}` sets.
- `npm run typecheck:web` fails on a key `t()` doesn't know and on an error code without catalog text.
- To see the app in another language, set the account language in Settings (or the `language` of the mocked session in E2E).
- Keyboard, focus and sheet motion on the iPhone can't be confirmed in Playwright: Chromium has no iOS keyboard, so a fix passes there and still jumps on the device. Report it as unconfirmed and ask the user to try it on the iPhone through `npm run dev:lan`.
