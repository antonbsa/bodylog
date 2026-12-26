import {
  expect,
  type Page,
  type Route,
  signedInEnglishSession,
  test,
  noEventDays,
} from "./fixtures"

// As `offline.spec.ts`: the worker answers navigations offline, and `page.route` still sees the app's API calls.
test.use({ serviceWorkers: "allow" })

const containers = [
  { capacityMl: 500, id: "c1", isDefault: true, name: "Bottle" },
]

type Log = { amountMl: number; id: string; loggedAt: string }

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })
}

/** A stateful water API that fails every call with a network error while `offline` holds; `requests` lists the log writes that reached it. */
async function mockApi(page: Page) {
  const server = {
    logs: [] as Log[],
    offline: false,
    refuse: false,
    requests: [] as string[],
    user: {
      ...signedInEnglishSession.user,
      waterEnabled: true,
      waterStopTime: "21:00" as string | null,
      waterTargetMl: 2800 as number | null,
    },
  }
  const week = {
    averages: { jointPain: {} },
    eventDays: noEventDays,
    isCurrentWeek: true,
    isPartialWeek: true,
    measurementCount: 0,
    recordedDates: [],
    weekEndDate: "2026-06-14",
    weekStartDate: "2026-06-08",
  }
  const answer = (path: string, handle: (route: Route) => unknown) =>
    page.route(`**${path}`, async (route) => {
      if (server.offline) {
        return route.abort("internetdisconnected")
      }

      await handle(route)
    })

  await answer("/api/auth/session", (route) =>
    json(route, { user: server.user }),
  )
  await answer("/api/tokens", (route) => json(route, { items: [] }))
  await answer("/api/goal", (route) =>
    json(route, { goal: null, startReference: {} }),
  )
  await answer("/api/measurements?*", (route) => json(route, { items: [] }))
  await answer("/api/dashboard/weekly", (route) =>
    json(route, {
      current: week,
      previous: { ...week, isCurrentWeek: false },
    }),
  )
  await answer("/api/water/containers", (route) =>
    json(route, { items: containers }),
  )
  await answer("/api/water/today", (route) =>
    json(route, {
      date: "2026-06-12",
      logs: server.logs,
      totalMl: server.logs.reduce((total, log) => total + log.amountMl, 0),
    }),
  )
  await answer("/api/water/logs/*", (route) => {
    const request = route.request()
    const id = request.url().split("/").at(-1) ?? ""

    server.requests.push(`${request.method()} ${id}`)

    if (server.refuse) {
      return json(
        route,
        {
          action: "",
          code: "WATER_LOG_TIME_OUT_OF_RANGE",
          message: "",
          name: "ValidationError",
          statusCode: 400,
        },
        400,
      )
    }

    if (request.method() === "DELETE") {
      server.logs = server.logs.filter((log) => log.id !== id)

      return json(route, { ok: true })
    }

    const log = { ...(request.postDataJSON() as Omit<Log, "id">), id }

    if (!server.logs.some((stored) => stored.id === id)) {
      server.logs.push(log)
    }

    return json(route, { log })
  })

  return server
}

type Server = Awaited<ReturnType<typeof mockApi>>

const card = (page: Page) => page.locator('[data-slot="water-card"]')
const toast = (page: Page) => page.locator('[data-slot="toast"]')
const strip = (page: Page) => page.locator("[data-slot=sync-strip]")
const addBottle = (page: Page) =>
  page.getByRole("button", { name: "Add Bottle, 500 ml" }).click()
const total = (ml: string) => new RegExp(`(?<![\\d,])${ml} of 2,800 ml`)

async function openOnline(page: Page) {
  await page.goto("/")
  await expect(card(page)).toContainText("of 2,800 ml")
  await page.evaluate(() => navigator.serviceWorker.ready)
  // The cache is written to the device a moment after the data arrives.
  await page.waitForTimeout(1500)
}

async function goOffline(page: Page, server: Server) {
  server.offline = true
  await page.context().setOffline(true)
}

async function reconnect(page: Page, server: Server) {
  server.offline = false
  await page.context().setOffline(false)
  await page.evaluate(() => window.dispatchEvent(new Event("online")))
}

test("drinks logged offline survive a reload, move the card and are stored once each", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 5, 12, 14) })
  const server = await mockApi(page)

  await openOnline(page)
  await goOffline(page, server)
  await addBottle(page)
  await expect(toast(page)).toContainText("Logged 500 ml")
  await addBottle(page)

  await expect(card(page)).toContainText(total("1,000"))
  await expect(page.locator("[data-slot=water-pace]")).toHaveText(
    "400 ml behind pace",
  )
  await expect(page.locator("[data-slot=water-pending]")).toBeVisible()
  await expect(strip(page)).toContainText("2 changes on this device")

  await page.reload()
  await expect(card(page)).toContainText(total("1,000"))

  await reconnect(page, server)

  await expect.poll(() => server.logs.length).toBe(2)
  await expect(page.locator("[data-slot=water-pending]")).toHaveCount(0)
  await expect(card(page)).toContainText(total("1,000"))
  expect(server.requests).toHaveLength(2)
})

test("Undo offline drops a pending drink without a request", async ({
  page,
}) => {
  const server = await mockApi(page)

  await openOnline(page)
  await goOffline(page, server)
  await addBottle(page)
  await toast(page).getByRole("button", { name: "Undo" }).click()

  await expect(card(page)).toContainText(total("0"))
  await reconnect(page, server)
  await page.waitForTimeout(500)
  expect(server.requests).toEqual([])
})

test("Undo offline of a synced drink deletes it after reconnecting", async ({
  page,
}) => {
  const server = await mockApi(page)

  await openOnline(page)
  await addBottle(page)
  await expect.poll(() => server.logs.length).toBe(1)
  await expect(card(page)).toContainText(total("500"))

  await goOffline(page, server)
  await toast(page).getByRole("button", { name: "Undo" }).click()
  await expect(card(page)).toContainText(total("0"))

  await reconnect(page, server)

  await expect.poll(() => server.logs).toEqual([])
  await expect(card(page)).toContainText(total("0"))
})

test("a drink logged before midnight syncs with its time, and the new day starts at zero", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 5, 12, 23, 50) })
  const server = await mockApi(page)

  await openOnline(page)
  await goOffline(page, server)
  await addBottle(page)
  await expect(card(page)).toContainText(total("500"))

  await page.clock.setSystemTime(new Date(2026, 5, 13, 8))
  await page.evaluate(() => window.dispatchEvent(new Event("focus")))

  await expect(card(page)).toContainText(total("0"))
  await reconnect(page, server)

  await expect.poll(() => server.logs.length).toBe(1)
  expect(new Date(server.logs[0].loggedAt).getDate()).toBe(12)
})

test("a refused drink shows among the failed changes and can be discarded", async ({
  page,
}) => {
  const server = await mockApi(page)

  await openOnline(page)
  await goOffline(page, server)
  await addBottle(page)
  server.refuse = true
  await reconnect(page, server)

  const failed = page.locator("[data-slot=failed-change]")

  await expect(failed).toContainText("the server refused a 500 ml water log")
  await expect(card(page)).toContainText(total("0"))

  await failed.getByRole("button", { name: "Discard" }).click()
  await expect(failed).toHaveCount(0)
})

test("logout warns about drinks still waiting", async ({ page }) => {
  const server = await mockApi(page)

  await openOnline(page)
  await goOffline(page, server)
  await addBottle(page)
  await page.getByRole("link", { name: "Settings" }).click()
  await page.getByRole("button", { name: "Log out" }).click()

  await expect(page.getByRole("alertdialog")).toContainText(
    "1 change has not synced yet",
  )
})

test("drinks queued by one user are never sent under another's session", async ({
  page,
}) => {
  const server = await mockApi(page)

  await openOnline(page)
  await goOffline(page, server)
  await addBottle(page)
  // The toast shows only once the drink is stored on the device; reloading earlier can lose it.
  await expect(toast(page)).toContainText("Logged 500 ml")

  // Signing in as someone else goes through a redirect, so the app opens anew: unconfirmed, on the stored user.
  await page.reload()
  await expect(card(page)).toContainText(total("500"))
  server.user = { ...server.user, id: "user-2" }
  await reconnect(page, server)

  await expect(card(page)).toContainText(total("0"))
  await page.waitForTimeout(1000)
  expect(server.requests).toEqual([])
})

test("Water settings queue offline and refresh the water once flushed", async ({
  page,
}) => {
  const server = await mockApi(page)
  let containerLoads = 0

  await page.route("**/api/me", (route) => {
    if (server.offline) {
      return route.abort("internetdisconnected")
    }

    Object.assign(server.user, route.request().postDataJSON())

    return json(route, { user: server.user })
  })
  page.on("request", (request) => {
    if (request.url().endsWith("/api/water/containers") && !server.offline) {
      containerLoads += 1
    }
  })
  await openOnline(page)
  await page.getByRole("link", { name: "Settings" }).click()
  await page.getByRole("link", { name: /^Water/ }).click()
  await expect(
    page.getByRole("button", { name: /^Daily target/ }),
  ).toBeVisible()
  await goOffline(page, server)

  await page.getByRole("button", { name: /^Daily target/ }).click()
  const form = page.getByRole("dialog", { name: "Daily target" })

  await form.getByLabel("Daily target").clear()
  await form.getByLabel("Daily target").pressSequentially("3000")
  await form.getByRole("button", { name: "Save" }).click()
  await expect(
    page.getByRole("button", { name: /^Daily target/ }),
  ).toContainText("3,000 ml")

  const before = containerLoads

  await reconnect(page, server)

  await expect.poll(() => server.user.waterTargetMl).toBe(3000)
  await expect.poll(() => containerLoads).toBeGreaterThan(before)
})

test("turning Water on for the first time waits for the server", async ({
  page,
}) => {
  const server = await mockApi(page)

  Object.assign(server.user, {
    waterEnabled: false,
    waterStopTime: null,
    waterTargetMl: null,
  })
  await page.route("**/api/me", (route) => route.abort("internetdisconnected"))
  await page.goto("/settings/water")

  const water = page.getByRole("switch", { name: "Track water" })

  await water.click()

  await expect(toast(page)).toContainText("Could not save")
  await expect(water).not.toBeChecked()
  await page.getByRole("link", { name: "Home" }).click()
  await expect(card(page)).toHaveCount(0)
})

test("the device keeps today's water for the current date only", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 5, 10, 12) })
  await mockApi(page)
  await openOnline(page)

  for (const day of [11, 12]) {
    await page.clock.setSystemTime(new Date(2026, 5, day, 12))
    await page.reload()
    await expect(card(page)).toContainText("of 2,800 ml")
    await page.waitForTimeout(1500)
  }

  const storedDates = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const open = indexedDB.open("keyval-store")

        open.onsuccess = () => {
          const read = open.result
            .transaction("keyval")
            .objectStore("keyval")
            .get("weekilo-query-cache")

          read.onsuccess = () =>
            resolve(
              JSON.parse(read.result)
                .clientState.queries.map(
                  (query: { queryKey: string[] }) => query.queryKey,
                )
                .filter(([, second]: string[]) => second === "today")
                .map(([, , date]: string[]) => date),
            )
        }
      }),
  )

  expect(storedDates).toEqual(["2026-06-12"])
})

test("a cold open in a new time zone ends on that zone's water and dashboard", async ({
  page,
}) => {
  const server = await mockApi(page)
  let dashboardLoads = 0

  await page.route("**/api/me", async (route) => {
    Object.assign(server.user, route.request().postDataJSON())
    server.logs = [
      { amountMl: 700, id: "new-zone", loggedAt: new Date().toISOString() },
    ]
    await json(route, { user: server.user })
  })
  await openOnline(page)

  // The answer is slow, so Home loads from the device and asks for "today" before the zone is stored.
  server.user = { ...server.user, timeZone: "Pacific/Kiritimati" }
  await page.route("**/api/auth/session", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800))
    await route.fallback()
  })
  page.on("request", (request) => {
    if (request.url().endsWith("/api/dashboard/weekly")) {
      dashboardLoads += 1
    }
  })
  await page.reload()

  await expect(card(page)).toContainText(total("700"))
  // One load on mount, another once the zone is stored.
  await expect.poll(() => dashboardLoads).toBeGreaterThan(1)
})

test("a drink synced while today's water is still loading stays on the card", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 5, 12, 14) })
  const server = await mockApi(page)

  await openOnline(page)
  await goOffline(page, server)
  // A date the device never loaded, so its first fetch races the sync.
  await page.clock.setSystemTime(new Date(2026, 5, 13, 14))
  await page.evaluate(() => window.dispatchEvent(new Event("focus")))
  await addBottle(page)
  await expect(card(page)).toContainText(total("500"))

  let fetches = 0

  await page.route("**/api/water/today", async (route) => {
    fetches += 1

    if (fetches > 1) {
      return route.fallback()
    }

    // Read before the drink arrives, answered after it did.
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await json(route, { date: "2026-06-13", logs: [], totalMl: 0 })
  })
  await reconnect(page, server)
  await expect.poll(() => server.logs.length).toBe(1)
  await page.waitForTimeout(1500)

  await expect(card(page)).toContainText(total("500"))
})
