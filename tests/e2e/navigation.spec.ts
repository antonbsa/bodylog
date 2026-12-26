import {
  expect,
  type Page,
  signedInEnglishSession,
  test,
  noEventDays,
} from "./fixtures"
import { expectEntryLoaded } from "./open-entry"

const THEME_STORAGE_KEY = "weekilo-theme"

const MAIN_ROUTES = [
  { heading: "Home", path: "/", tab: "Home" },
  { heading: "History", path: "/history", tab: "History" },
  { heading: "Trends", path: "/trends", tab: "Trends" },
  { heading: "Settings", path: "/settings", tab: "Settings" },
] as const

async function mockApi(page: Page, authenticated = true) {
  await page.route("**/api/auth/session", async (route) => {
    await route.fulfill({
      body: JSON.stringify(
        authenticated
          ? signedInEnglishSession
          : {
              action: "Entre novamente para continuar.",
              code: "SESSION_INVALID",
              message: "Sessão inválida ou expirada.",
              name: "UnauthorizedError",
              statusCode: 401,
            },
      ),
      contentType: "application/json",
      status: authenticated ? 200 : 401,
    })
  })
  await page.route("**/api/dashboard/weekly", async (route) => {
    const emptyWeek = {
      weekStartDate: "2026-06-08",
      weekEndDate: "2026-06-14",
      measurementCount: 0,
      isCurrentWeek: true,
      isPartialWeek: true,
      averages: {
        weightKg: null,
        bmi: null,
        bodyFatPercentage: null,
        bodyFatKg: null,
        musclePercentage: null,
        muscleKg: null,
        restingMetabolismKcal: null,
        jointPain: {},
      },
      eventDays: noEventDays,
    }

    await route.fulfill({
      body: JSON.stringify({
        current: emptyWeek,
        previous: { ...emptyWeek, isCurrentWeek: false, isPartialWeek: false },
      }),
      contentType: "application/json",
      status: 200,
    })
  })
  await page.route("**/api/history/weeks*", (route) =>
    route.fulfill({
      body: JSON.stringify({ nextBefore: null, weeks: [] }),
      contentType: "application/json",
      status: 200,
    }),
  )
  await page.route("**/api/measurements?*", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ items: [] }),
      contentType: "application/json",
      status: 200,
    })
  })
  await page.route("**/api/measurements/by-date/*", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        action: "Informe outra data.",
        code: "MEASUREMENT_NOT_FOUND",
        message: "Medida não encontrada.",
        name: "NotFoundError",
        statusCode: 404,
      }),
      contentType: "application/json",
      status: 404,
    })
  })
}

function getToday() {
  const today = new Date()

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-")
}

const mainNav = (page: Page) =>
  page.getByRole("navigation", { name: "Main navigation" })

test("bottom bar shows five items in order with the central register button", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/")

  const items = mainNav(page).getByRole("link")

  await expect(items).toHaveCount(5)
  await expect(items.nth(0)).toHaveText("Home")
  await expect(items.nth(1)).toHaveText("History")
  await expect(items.nth(2)).toHaveAttribute("aria-label", "Log measurement")
  await expect(items.nth(2)).toHaveText("")
  await expect(items.nth(3)).toHaveText("Trends")
  await expect(items.nth(4)).toHaveText("Settings")
  await expect(items.nth(2)).toHaveAttribute(
    "href",
    `/entry?date=${getToday()}`,
  )

  const position = await mainNav(page).evaluate(
    (element) =>
      getComputedStyle(element.parentElement as HTMLElement).position,
  )

  expect(position).not.toBe("fixed")
})

for (const route of MAIN_ROUTES) {
  test(`deep link ${route.path} works after reload and marks its tab`, async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto(route.path)

    for (const phase of ["load", "reload"]) {
      if (phase === "reload") {
        await page.reload()
      }

      await expect(
        page.getByRole("heading", { level: 1, name: route.heading }),
      ).toBeVisible()
      await expect(mainNav(page).locator('[aria-current="page"]')).toHaveText(
        route.tab,
      )
      await expect(mainNav(page).locator('[aria-current="page"]')).toHaveCount(
        1,
      )
    }
  })
}

test("navigates between tabs and focuses the new page title", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/")

  for (const route of [...MAIN_ROUTES].reverse()) {
    await mainNav(page).getByRole("link", { name: route.tab }).click()

    await expect(page).toHaveURL(route.path)
    await expect(
      page.getByRole("heading", { level: 1, name: route.heading }),
    ).toBeFocused()
    await expect(mainNav(page).locator('[aria-current="page"]')).toHaveText(
      route.tab,
    )
  }
})

const tabScrollTop = (page: Page) =>
  page.getByRole("main").evaluate((element) => element.scrollTop)

/** Scrolls the tab content to its end on a screen short enough for every tab to overflow. */
async function scrollToEnd(page: Page) {
  // Retried, since the screen is too short to scroll until its content renders.
  await expect
    .poll(() =>
      page.getByRole("main").evaluate((element) => {
        element.scrollTo(0, element.scrollHeight)

        return element.scrollTop
      }),
    )
    .toBeGreaterThan(0)
}

test("Home opens at the top after Settings was scrolled to the end", async ({
  page,
}) => {
  await page.setViewportSize({ height: 300, width: 390 })
  await mockApi(page)
  await page.goto("/")
  await scrollToEnd(page)
  await mainNav(page).getByRole("link", { name: "Settings" }).click()
  await expect(page).toHaveURL("/settings")
  await scrollToEnd(page)
  await mainNav(page).getByRole("link", { name: "Home" }).click()

  await expect(
    page.getByRole("heading", { level: 1, name: "Home" }),
  ).toBeInViewport()
  expect(await tabScrollTop(page)).toBe(0)
})

for (const route of MAIN_ROUTES) {
  test(`tapping the active ${route.tab} tab scrolls it to the top`, async ({
    page,
  }) => {
    await page.setViewportSize({ height: 200, width: 390 })
    await mockApi(page)
    await page.goto(route.path)
    await expect(
      page.getByRole("heading", { level: 1, name: route.heading }),
    ).toBeVisible()
    await scrollToEnd(page)
    await mainNav(page).getByRole("link", { name: route.tab }).click()

    await expect.poll(() => tabScrollTop(page)).toBe(0)
    await expect(page).toHaveURL(route.path)
  })
}

test("central button opens the registration route without the bar", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/")
  await page.getByRole("link", { name: "Log measurement" }).click()

  await expect(page).toHaveURL(`/entry?date=${getToday()}`)
  await expect(page.getByLabel("Weight")).toBeVisible()
  await expect(mainNav(page)).toHaveCount(0)

  await page.reload()
  await expect(page.getByLabel("Weight")).toBeVisible()
  await expect(mainNav(page)).toHaveCount(0)
})

test("registration cancel returns to the previous screen", async ({ page }) => {
  await mockApi(page)
  await page.goto("/history")
  await page.getByRole("link", { name: "Log measurement" }).click()
  await expectEntryLoaded(page)
  await page.getByRole("button", { name: "Cancel" }).click()

  await expect(page).toHaveURL("/history")
})

const historyLength = (page: Page) => page.evaluate(() => history.length)

test("switching tabs does not grow browser history", async ({ page }) => {
  await mockApi(page)
  await page.goto("/")

  const before = await historyLength(page)

  for (const route of [...MAIN_ROUTES].reverse()) {
    await mainNav(page).getByRole("link", { name: route.tab }).click()
    await expect(page).toHaveURL(route.path)
  }

  expect(await historyLength(page)).toBe(before)
})

test("registration opened from History returns there without growing history", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/history")

  const before = await historyLength(page)

  await page.getByRole("link", { name: "Log measurement" }).click()
  await expectEntryLoaded(page)
  await expect(page).toHaveURL(/\/entry/)
  expect(await historyLength(page)).toBe(before)

  await page.getByRole("button", { name: "Cancel" }).click()
  await expect(page).toHaveURL("/history")
  expect(await historyLength(page)).toBe(before)
})

test("changing the date keeps the origin for Cancel", async ({ page }) => {
  await mockApi(page)
  await page.goto("/trends")
  await page.getByRole("link", { name: "Log measurement" }).click()
  await expectEntryLoaded(page)
  await page.getByRole("button", { name: "Previous day" }).click()
  await page.waitForURL(
    (url) =>
      url.pathname === "/entry" && url.searchParams.get("date") !== getToday(),
  )
  await page.getByRole("button", { name: "Cancel" }).click()

  await expect(page).toHaveURL("/trends")
})

test("hides the bar on the login screen", async ({ page }) => {
  await mockApi(page, false)
  await page.goto("/history")

  await expect(
    page.getByRole("link", { name: "Sign in with GitHub" }),
  ).toBeVisible()
  await expect(mainNav(page)).toHaveCount(0)
})

test("unknown paths show the not-found screen without the bar", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/rota-inexistente")

  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible()
  await expect(mainNav(page)).toHaveCount(0)
})

test("a stored theme preference is applied before React mounts", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/")
  await page.evaluate(
    (key) => localStorage.setItem(key, "dark"),
    THEME_STORAGE_KEY,
  )

  // Abort the app bundle so only the inline script in index.html can set the attribute.
  await page.route("**/*", (route) =>
    route.request().resourceType() === "script"
      ? route.abort()
      : route.fallback(),
  )
  await page.reload()

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  await expect(page.locator("#root")).toBeEmpty()
})

test("a stored theme preference persists across reloads and drives the theme", async ({
  page,
}) => {
  await mockApi(page)
  await page.emulateMedia({ colorScheme: "dark" })
  await page.goto("/")
  await page.evaluate(
    (key) => localStorage.setItem(key, "light"),
    THEME_STORAGE_KEY,
  )
  await page.reload()

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "oklch(0.97 0 0)",
  )

  await page.reload()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
})

test("system mode follows the OS theme live", async ({ page }) => {
  await mockApi(page)
  await page.emulateMedia({ colorScheme: "light" })
  await page.goto("/")

  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.*/)
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "oklch(0.97 0 0)",
  )

  await page.emulateMedia({ colorScheme: "dark" })

  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "oklch(0.18 0 0)",
  )

  await page.emulateMedia({ colorScheme: "light" })
})
