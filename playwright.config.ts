/// <reference types="node" />

import { defineConfig, devices } from "@playwright/test"

// Use a dedicated E2E port so Playwright does not reuse a stale manual Vite server on 5173.
// E2E_PORT lets parallel worktrees each run their own server.
const webPort = Number(process.env.E2E_PORT || 5174)
const webBaseUrl = `http://localhost:${webPort}`
// Agents capture stdout, so `list` would put a line per test into their context.
const localReporter = process.stdout.isTTY ? "list" : "dot"

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  // One CI retry absorbs runner-speed flakes; the report still lists them as flaky.
  retries: process.env.CI ? 1 : 0,
  // A worker and its Chromium saturate about two cores, so a 4 vCPU runner gains nothing past 2 workers; shards scale instead.
  workers: process.env.CI ? 2 : undefined,
  // CI uploads the HTML report as an artifact when E2E fails.
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : localReporter,
  webServer: {
    // Each test opens a cold browser context, which loads ~86 unbundled modules from `vite serve` but 3 files from the build.
    command: `npm --workspace @weekilo/web exec -- vite build && npm --workspace @weekilo/web exec -- vite preview --host localhost --port ${webPort} --strictPort`,
    reuseExistingServer: true,
    url: webBaseUrl,
  },
  use: {
    baseURL: webBaseUrl,
    // A worker answers requests before `page.route` sees them, so specs opt in only when they test offline behavior.
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // One project per layout (ADR 0074): the folder a spec is in decides the width it runs at.
  projects: [
    {
      name: "narrow",
      testIgnore: "wide/**",
      use: {
        ...devices["Desktop Chrome"],
        // The widest narrow layout.
        viewport: { height: 720, width: 1023 },
      },
    },
    {
      name: "wide",
      testMatch: "wide/**/*.spec.ts",
      use: {
        ...devices["Desktop Chrome"],
        // The narrowest wide layout.
        viewport: { height: 720, width: 1024 },
      },
    },
  ],
})
