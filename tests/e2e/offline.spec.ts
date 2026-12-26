import {
  expect,
  signedInEnglishSession,
  test,
  type Page,
  noEventDays,
} from "./fixtures"

// The installed app's worker answers navigations offline, so these specs let it run; `page.route` still sees the app's own API calls.
test.use({ serviceWorkers: "allow" })

/** Answers the signed-in Home's calls, and fails them all with a network error while `net.offline` holds. */
async function mockHome(page: Page) {
  const net = { offline: false }
  const answer = (path: string, body: unknown) =>
    page.route(`**${path}`, (route) =>
      net.offline
        ? route.abort("internetdisconnected")
        : route.fulfill({
            body: JSON.stringify(body),
            contentType: "application/json",
          }),
    )
  const emptyWeek = {
    averages: { jointPain: {} },
    eventDays: noEventDays,
    isCurrentWeek: true,
    isPartialWeek: true,
    measurementCount: 0,
    recordedDates: [],
    weekEndDate: "2026-06-14",
    weekStartDate: "2026-06-08",
  }

  await answer("/api/auth/session", signedInEnglishSession)
  await answer("/api/goal", { goal: null, startReference: {} })
  await answer("/api/dashboard/weekly", {
    current: emptyWeek,
    previous: { ...emptyWeek, isCurrentWeek: false },
  })
  await answer("/api/measurements?*", { items: [] })

  return net
}

test("opens offline after one online load, still signed in", async ({
  context,
  page,
}) => {
  const net = await mockHome(page)

  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  // The cache is written to the device a moment after the data arrives.
  await page.waitForTimeout(1500)

  await context.setOffline(true)
  net.offline = true
  await page.reload()

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Sign in" })).toHaveCount(0)
  await expect(page.locator("[data-slot=sync-strip]")).toContainText("Offline")
})

test("a cold open with nothing stored shows No connection and retries", async ({
  page,
}) => {
  const net = await mockHome(page)

  net.offline = true
  await page.goto("/")

  await expect(
    page.getByRole("heading", { name: "No connection" }),
  ).toBeVisible()
  await expect(page.getByRole("heading", { name: "Sign in" })).toHaveCount(0)

  net.offline = false
  await page.getByRole("button", { name: "Try again" }).click()

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible()
})

test("Settings offline keeps its info, disables server actions and syncs a profile edit on reconnect", async ({
  context,
  page,
}) => {
  const net = await mockHome(page)
  const patches: unknown[] = []

  await page.route("**/api/tokens", (route) =>
    net.offline
      ? route.abort("internetdisconnected")
      : route.fulfill({
          body: JSON.stringify({
            items: [
              {
                createdAt: "2026-11-02T12:00:00.000Z",
                id: "t1",
                lastFour: "x9Qk",
                lastUsedAt: null,
                name: "Laptop",
              },
            ],
          }),
          contentType: "application/json",
        }),
  )
  await page.route("**/api/me", (route) => {
    if (net.offline) {
      return route.abort("internetdisconnected")
    }

    patches.push(route.request().postDataJSON())

    return route.fulfill({
      body: JSON.stringify({
        user: { ...signedInEnglishSession.user, lengthUnit: "in" },
      }),
      contentType: "application/json",
    })
  })

  await page.goto("/settings/ai-agents")
  await expect(page.getByText("Laptop")).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForTimeout(1500)

  await context.setOffline(true)
  net.offline = true
  await page.reload()

  await expect(page.getByText("Laptop")).toBeVisible()
  await expect(page.getByRole("alert")).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: "Create token" }),
  ).toBeDisabled()
  await page.getByRole("link", { name: "Back" }).click()
  await expect(page.getByRole("button", { name: /^Goal/ })).toBeDisabled()
  await expect(page.getByRole("link", { name: /^AI agents/ })).toContainText(
    "1 token",
  )

  await page.getByRole("link", { name: "Import and export" }).click()
  await expect(page.getByRole("button", { name: /Export CSV/ })).toBeDisabled()
  await expect(page.getByRole("button", { name: /Import CSV/ })).toBeDisabled()

  await page.getByRole("link", { name: "Back" }).click()
  await page.getByRole("link", { name: /^Preferences/ }).click()

  await page
    .getByRole("region", { name: "Language & units" })
    .getByRole("button", { name: /Lengths/ })
    .click()
  await page.getByRole("radio", { name: "Inches (in)" }).click()
  await expect(page.locator("[data-slot=sync-strip]")).toContainText(
    "1 change on this device",
  )

  await context.setOffline(false)
  net.offline = false
  await page.evaluate(() => window.dispatchEvent(new Event("online")))

  await expect.poll(() => patches).toEqual([{ lengthUnit: "in" }])
})

/** Opens `path` with the worker already in control, as on any open after the first, so a later worker swap counts as a new deploy. */
async function openControlled(page: Page, path: string) {
  await page.goto(path)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect
    .poll(() =>
      page.evaluate(() => navigator.serviceWorker.controller !== null),
    )
    .toBe(true)
}

/** Fires what a new deploy's worker taking over fires; a real swap would need a second build served mid-test. */
async function announceNewDeploy(page: Page) {
  await page.evaluate(() => {
    Object.assign(window, { openedBeforeDeploy: true })
    navigator.serviceWorker.dispatchEvent(new Event("controllerchange"))
  })
}

// An evaluate caught mid-reload throws; the poll asks again once the new page is up.
const reloadedSinceDeploy = (page: Page) =>
  page.evaluate(() => !("openedBeforeDeploy" in window)).catch(() => false)

test("a new deploy reloads the app at once when no form has edits", async ({
  page,
}) => {
  await mockHome(page)
  await openControlled(page, "/")

  await announceNewDeploy(page)

  await expect.poll(() => reloadedSinceDeploy(page)).toBe(true)
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible()
})

test("a new deploy waits for a form's unsaved edits before reloading", async ({
  page,
}) => {
  await mockHome(page)
  await page.route("**/api/tokens", (route) =>
    route.fulfill({
      body: JSON.stringify({ items: [] }),
      contentType: "application/json",
    }),
  )
  await openControlled(page, "/settings/preferences")

  await page.getByRole("button", { name: /^Height/ }).click()
  const dialog = page.getByRole("dialog", { name: "Height" })

  await dialog.getByLabel("Height").clear()
  await dialog.getByLabel("Height").pressSequentially("172")
  await announceNewDeploy(page)
  await page.waitForTimeout(1000)

  expect(await reloadedSinceDeploy(page)).toBe(false)
  await expect(dialog.getByLabel("Height")).toHaveValue("172")

  await page.keyboard.press("Escape")

  await expect.poll(() => reloadedSinceDeploy(page)).toBe(true)
})

test("a new deploy waits while a new API token is on screen", async ({
  page,
}) => {
  await mockHome(page)
  await page.route("**/api/tokens", (route) =>
    route.fulfill({
      body: JSON.stringify(
        route.request().method() === "POST"
          ? {
              createdAt: "2026-06-12T10:00:00.000Z",
              id: "t1",
              lastFour: "wxyz",
              lastUsedAt: null,
              name: "Agent",
              token: "blt_secret_wxyz",
            }
          : { items: [] },
      ),
      contentType: "application/json",
    }),
  )
  await openControlled(page, "/settings/ai-agents")

  await page.getByRole("button", { name: "Create token" }).click()
  const dialog = page.getByRole("dialog")

  await dialog.getByRole("textbox").fill("Agent")
  await dialog.getByRole("button", { name: "Create token" }).click()
  await expect(dialog.getByRole("textbox")).toHaveValue("blt_secret_wxyz")
  await announceNewDeploy(page)
  await page.waitForTimeout(1000)

  expect(await reloadedSinceDeploy(page)).toBe(false)
  await expect(dialog.getByRole("textbox")).toHaveValue("blt_secret_wxyz")

  await dialog.getByRole("button", { name: "Done" }).click()

  await expect.poll(() => reloadedSinceDeploy(page)).toBe(true)
})
