# tests

Conventions for the test tiers under root `tests/`.

## Tiers

- `tests/api` (Vitest, `npm run test:unit`): domain logic (derived values, validation, week grouping, averages, comparison), repositories, and routes called in-process through `app.request(path, init, env)` over the SQLite-backed D1 in `tests/api/sqlite-d1.ts` (Node's `node:sqlite` with the real migrations). `tests/api/test-env.ts` builds that env and writes users, `sessions` rows and measurements straight to the tables; a request authenticates with the cookie it returns. The OAuth providers' HTTP calls are stubbed with `vi.stubGlobal("fetch", ...)`. No server or port.
- `tests/web` (Vitest, same command): pure functions from `apps/web/src/utils/`. No DOM.
- `tests/infra` (Vitest, same command): Node scripts under `infra/scripts/`, run as child processes with a fake `npx` first on `PATH`, so no test reaches Cloudflare; the local seed SQL runs on the SQLite-backed D1 instead.
- `tests/e2e` (Playwright, `npm run test:e2e`): complete user flows in Chromium against the production build (`vite build`, then `vite preview` on `E2E_PORT`, default 5174), with every `/api/*` call mocked through `page.route`; specs import `test` from `tests/e2e/fixtures.ts`, which answers any unmocked `/api/*` call with a 500, so a missing mock shows up as the app's error state. It exercises the UI, never the real API or D1, so a flow that depends on API behavior also needs a `tests/api` test. UI behind `import.meta.env.DEV` never renders there; check it by hand under `npm run dev`.
- `tests/e2e-api` (Playwright, `npm run test:e2e:api`, config `playwright.real-api.config.ts`): a few flows (session, registration, history) against the real API on one origin, `http://localhost:${E2E_API_PORT}` (default 8788), where `wrangler dev --env e2e` serves the built web app and the test-only Worker entry `apps/api/src/e2e.ts`. Each test starts with `signInFreshUser(context, measurements)` from `tests/e2e-api/fixtures.ts`, which calls `POST /api/test/session` to create its own user, data and session, so tests run in any order and in parallel; seed past dates as fixed values. The local D1 and the web build it serves live in the gitignored `.e2e-state/`, deleted and migrated at the start of every run, separate from the dev D1 in `apps/api/.wrangler/`. It complements the mocked tier instead of replacing it: a new UI flow goes in `tests/e2e`, and this tier only gets flows whose value is the real web–API contract.

## Iterate with filters

Each full run is CI's job; while iterating, filter by file or name, then run each affected full suite once after a large chunk of work:

```bash
npx vitest run --config vitest.config.ts tests/api/measurement-api.test.ts -t "missing measurement"
npx playwright test tests/e2e/registration.spec.ts -g "for editing"
```

- Output is compact when stdout isn't a TTY (agents' shells, or piped through `cat`): Playwright uses its `dot` reporter, and a failure still prints its error details at the end.
- Delegation: a subagent runs only the filtered files or names for what it touched; the orchestrator runs each affected full suite (`test:e2e`, `test:e2e:api`) once before review. Symptom: an orchestrated run repeats the full e2e suites after every step. Why it slips: each full run passes, so nothing flags the repetition, and its output stays in the context of every later turn. Verify: the subagent's commands name a file or `-g` filter, and each full suite appears once in the orchestrator's log.

## E2E server reuse

- Symptom: e2e results don't match your code (a fix seems to have no effect, or another branch's UI shows up). Why it slips: `playwright.config.ts` sets `reuseExistingServer: true`, so a server already on the configured port (default 5174, set by `E2E_PORT`), possibly from another worktree or serving an older build, is used instead of building and starting yours.
- Verify before trusting a run: `lsof -i :${E2E_PORT:-5174}` (substitute the port you set) shows nothing, or shows a process started from your worktree. A server held by another session is contention: leave it running and tell the owner instead of killing it.
- The real-API tier sets `reuseExistingServer: false`, so a run fails fast when the API port (default 8788, set by `E2E_API_PORT`) is taken instead of testing against another run's D1; `lsof -i :${E2E_API_PORT:-8788}` shows who holds it.
- Parallel worktrees each take their own ports: `E2E_PORT=5190 npm run test:e2e` and `E2E_API_PORT=8791 npm run test:e2e:api`. Unset, they use 5174 and 8788. The specs take the origin from the page, so no spec needs editing for a new port.

## UI screenshots

The screenshot a UI issue is validated with comes from a temporary spec under `tests/e2e` that reuses that tier's mocks, at 390 px width in dark mode (light as well only when the change is about how light mode looks), saved outside the repo; delete the spec before committing. Symptom: the capture stops at the tab bar and cuts off the section you wanted. Why it slips: tab screens scroll inside an inner container under a `100dvh` root, so `fullPage: true` still captures one viewport, and the spec passes either way. Verify by opening each PNG; capture the element with `locator.screenshot()` or scroll it into view first.

Every PNG an agent reads stays in its context and is re-read on each later turn, so the capture budget is part of the check:

- Scale and crop: shoot at `deviceScaleFactor: 1` on both sides, the app (`devices["Desktop Chrome"]` already does) and the prototype (`docs/product/prototype/mobile-redesign.html`). Capture the region the criterion is about with `locator.screenshot()`, or one viewport when the whole screen is the point, and use the same crop on both sides so the pair compares 1:1. Symptom: a prototype PNG twice as wide as the app one. Why it slips: a standalone `chromium.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })` renders fine and the pair still looks comparable, at four times the pixels. Verify: `file <png>` prints the viewport or element width (`390 x ...`), not double it.
- Shot list: one shot per state an acceptance criterion names. Light theme at 390 px is the default; add dark or 320 px only for a criterion or change that touches theme tokens or a narrow layout.
- Re-shoot only after a change that affects that shot: reading an unchanged PNG again adds the image to context again. Compare the pair once and write the differences down as text, then work from the text.
- Image budget in a delegated run: the agent that implements the UI shoots and compares. The reviewer or orchestrator reads only the final app and prototype pair per state, not the iteration shots. Verify by counting the PNG reads in each transcript against the states the criteria name.

## Loading states

- Hold the response instead of faking a delay: a `page.route` whose handler awaits a promise the test resolves, registered after the mock helper and calling `route.fallback()` once released, so the real mock still answers. Assert `aria-busy`, the blocks' `aria-hidden`, and the heights before and after, then release.
- `page.emulateMedia({ reducedMotion: "reduce" })` plus `toHaveCSS("animation-name", "none")` covers the static state.
- Run a new layout assertion once against the code without the fix: a width or offset check can pass while the bug is there, when the neighbouring element is aligned the other way, so a test that never went red proves nothing.

## SQLite is not D1

An API test passing proves the SQL runs on Node's SQLite, not on D1; [apps/api/AGENTS.md](../apps/api/AGENTS.md) "SQL that only SQLite has run" has the real check.
