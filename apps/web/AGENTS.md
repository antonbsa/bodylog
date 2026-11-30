# apps/web

Frontend conventions for the React/Vite PWA (react-router, TanStack Query, Tailwind CSS and shadcn/ui, Phosphor icons). User-visible text is Brazilian Portuguese.

## Component placement

- `src/screens/<Name>Screen.tsx` is one route's screen; `src/screens/components/` holds the BodyLog-specific pieces screens compose (cards, fields, sheets, tab bar).
- `src/components/` holds only app-agnostic primitives with no product knowledge (`Button`, `MaskedNumberInput`, `ToastProvider`).
- Pure logic (formatting, masks, form state, summaries) goes in `src/utils/`, where `tests/web` unit-tests it without a browser; a screen keeps only wiring.
- Migrated and new UI uses Tailwind classes from the scale with colors from `src/styles/tokens.css` (ADR 0051); screens not yet migrated keep plain CSS per screen in `src/styles/`, with every color a custom property from `tokens.css` in both light and dark. Until the last screen migrates, `tokens.css` also reverts browser defaults that Tailwind's preflight resets (`@layer base`), so unmigrated screens look unchanged.

## Data and server state

- HTTP calls live in `src/api/<resource>.ts` on top of `api()` from `api/client.ts` (same-origin `/api`, `no-store`), and turn error responses into `AppError`s with `throwApiError` from `infra/errors.ts`. Screens and hooks call these functions, never `fetch`.
- Reads go through TanStack Query (ADR 0037) with keys from `api/queryKeys.ts`, wrapped in a `src/hooks/use*.ts` hook when the screen needs more than one query's state; error text comes from `formatApiErrorMessage`.
- Symptom: after saving, deleting or importing, a screen keeps showing the old data until a reload. Why it slips: every screen renders correctly on its own and the e2e mocks return fresh data per request. Verify: a new query key starts with the `"measurements"` prefix (or is added to `invalidateMeasurementData`), and the write path awaits `invalidateMeasurementData(queryClient)`.
- Wire shapes come from root `types/`; `src/types.ts` only extends them for web-only views.

## Design system

- Tailwind CSS 4 and shadcn/ui on Radix primitives (ADR 0051); the scale, touch sizes and dialog rules are in [ui-direction](../../docs/product/ui-direction.md#design-system). New UI uses shadcn components and scale values.
- Screens migrate one at a time. Until the last migration removes it, Radix Themes remains on the screens not yet migrated, with their per-screen CSS.
- `src/styles/tokens.css` is the Tailwind entry and `@theme` source: it resets Tailwind's default scales, so only the ADR 0051 values exist, and it holds the colors for light and dark. shadcn components are added with the CLI (`npx shadcn@latest add <name>`, configured by `components.json`) into `src/components/ui/`, and every import inside `src/` may use the `@/` alias for `src/`.
- `src/utils/**` imports stay relative. Symptom: `npm run typecheck:tests` fails on a `@/` import in a util the web unit tests cover. Why it slips: `typecheck:web` and the Vite build resolve `@/`, while `tests/tsconfig.json` compiles `src/utils` without the alias. Verify: `grep -rn '"@/' apps/web/src/utils` prints nothing.
- Symptom: a value off the ADR 0051 scale (`p-[13px]`, `text-[15px]`) ships and screens drift apart. Why it slips: Tailwind generates any arbitrary value, so typecheck and build pass; a raw px in a per-screen CSS file bypasses the lint rule too. Verify: `npm run lint` passes (the `no-restricted-syntax` rule in `eslint.config.mjs` flags arbitrary values in strings and template literals), and `grep -rnE "[0-9]px" apps/web/src --include='*.tsx'` shows no raw size in a `className`. A value the scale lacks becomes a named token in `tokens.css`.
- While Radix Themes is mounted, the `<Theme>` in `main.tsx` follows the resolved theme and points Radix's gray and accent scales at the tokens in `styles.css`. Symptom: a Radix component looks right in one theme and clashes in the other. Why it slips: you usually check only the OS theme you're on. Verify the screen in Ajustes with both light and dark selected.

## Loading states

- Two patterns coexist: a skeleton for a content area's first load, a spinner for an action or a short message. Both are app-agnostic primitives in `src/components/`: `Skeleton`, `LoadingText`, and `BusyLabel` (also exposed as `Button`'s `busy` and `busyLabel` props).
- A skeleton keeps the loaded content's size, sits inside a region with `aria-busy` while loading, and is `aria-hidden`; the muted dash stays for "loaded, no data", so a dash never means "still loading".
- A busy label puts the idle and busy text in one grid cell, so the button keeps the wider width; the spinner is `aria-hidden`, so screen readers announce only the text.
- Busy labels end in `…`, never `...`, in the web app and in the server-rendered hand-off page under `apps/api`.
- The global reduced-motion rule only shortens durations, which freezes a spinner or pulse mid-cycle; each animation needs its own `animation: none` block under `prefers-reduced-motion: reduce`.

## Barrel imports

- Import each Phosphor icon from `@phosphor-icons/react/dist/csr/<Icon>` and the day-picker locale from `react-day-picker/locale/pt-BR`; `no-restricted-imports` in `eslint.config.mjs` enforces both. Symptom: the first `npm run dev:lan` load on a phone sits on a blank page for ~15 s. Why it slips: Vite's dev optimizer pre-bundles everything a barrel re-exports (6.4 MB for Phosphor, 1.5 MB for the locales), while desktop loads it from localhost in under a second and the production build tree-shakes it. Verify: `npm run lint` passes, and after a dev load `ls apps/web/node_modules/.vite/deps/ | grep -E "^(@phosphor-icons_react|react-day-picker_locale)\.js$"` prints nothing.
