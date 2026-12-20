import { expect, signedInEnglishSession, test, type Page } from "./fixtures"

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
