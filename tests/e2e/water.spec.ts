import {
  expect,
  type Page,
  type Route,
  signedInEnglishSession,
  test,
  noEventDays,
} from "./fixtures"

const containers = [
  { capacityMl: 500, id: "c1", isDefault: true, name: "Bottle" },
  { capacityMl: 250, id: "c2", isDefault: false, name: "Glass" },
]

type Log = { amountMl: number; id: string }

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })
}

/** A refusal in the server's error shape. */
function refuse(route: Route, code: string) {
  return json(
    route,
    { action: "", code, message: "", name: "ValidationError", statusCode: 400 },
    400,
  )
}

/** A stateful water API: `logs` and `user` are what the server holds, `failWrites` makes every log write answer 500, `loseResponses` stores a log but drops the answer, and log writes wait for `writeGate`. */
async function mockApi(page: Page, waterEnabled = true) {
  const server = {
    failWrites: false,
    logs: [] as Log[],
    loseResponses: false,
    writeGate: Promise.resolve(),
    user: {
      ...signedInEnglishSession.user,
      waterEnabled,
      waterStopTime: waterEnabled ? "21:00" : null,
      waterTargetMl: waterEnabled ? 2800 : null,
    },
  }
  const week = {
    averages: { jointPain: {} },
    eventDays: noEventDays,
    isCurrentWeek: true,
    isPartialWeek: true,
    measurementCount: 0,
    weekEndDate: "2026-06-14",
    weekStartDate: "2026-06-08",
  }

  await page.route("**/api/auth/session", (route) =>
    json(route, { user: server.user }),
  )
  await page.route("**/api/tokens", (route) => json(route, { items: [] }))
  await page.route("**/api/goal", (route) => json(route, { goal: null }))
  await page.route("**/api/measurements?*", (route) =>
    json(route, { items: [] }),
  )
  await page.route("**/api/dashboard/weekly", (route) =>
    json(route, {
      current: week,
      previous: { ...week, isCurrentWeek: false, isPartialWeek: false },
    }),
  )
  await page.route("**/api/water/containers", (route) =>
    json(route, { items: containers }),
  )
  await page.route("**/api/water/today", (route) =>
    json(route, {
      date: "2026-06-12",
      logs: server.logs,
      totalMl: server.logs.reduce((total, log) => total + log.amountMl, 0),
    }),
  )
  await page.route("**/api/water/logs/*", async (route) => {
    const request = route.request()
    const id = request.url().split("/").at(-1) ?? ""

    await server.writeGate

    if (server.failWrites) {
      return json(route, {}, 500)
    }

    if (request.method() === "DELETE") {
      server.logs = server.logs.filter((log) => log.id !== id)

      return json(route, { ok: true })
    }

    const log = { ...(request.postDataJSON() as { amountMl: number }), id }

    server.logs.push(log)

    return server.loseResponses ? route.abort() : json(route, { log })
  })

  return server
}

const card = (page: Page) => page.locator('[data-slot="water-card"]')
const toast = (page: Page) => page.locator('[data-slot="toast"]')
const adjustForm = (page: Page) =>
  page.getByRole("dialog", { name: "Adjust water" })
const amounts = (logs: Log[]) => logs.map((log) => log.amountMl)

async function openAdjust(page: Page) {
  await page.getByRole("button", { name: "Adjust today's water" }).click()
}

test("the default container logs its capacity, and Undo deletes only that log", async ({
  page,
}) => {
  const server = await mockApi(page)

  server.logs = [{ amountMl: 300, id: "earlier" }]
  await page.goto("/")
  await page.getByRole("button", { name: "Add Bottle, 500 ml" }).click()

  await expect(toast(page)).toContainText("Logged 500 ml")
  await expect(card(page)).toContainText(/(?<!\d)800 of 2,800 ml/)
  expect(amounts(server.logs)).toEqual([300, 500])

  await toast(page).getByRole("button", { name: "Undo" }).click()

  await expect(card(page)).toContainText(/(?<!\d)300 of 2,800 ml/)
  expect(server.logs).toEqual([{ amountMl: 300, id: "earlier" }])
})

test("another container logs from the sheet, and adjusting removes water", async ({
  page,
}) => {
  const server = await mockApi(page)

  await page.goto("/")
  await page.getByRole("button", { name: "Other containers" }).click()
  await page.getByRole("button", { name: /^Glass/ }).click()
  await expect(card(page)).toContainText(/(?<!\d)250 of 2,800 ml/)

  await openAdjust(page)
  await adjustForm(page).getByRole("radio", { name: "Remove" }).click()
  await adjustForm(page).getByLabel("Amount").pressSequentially("100")
  await adjustForm(page).getByRole("button", { name: "Remove" }).click()

  await expect(adjustForm(page)).toBeHidden()
  await expect(toast(page)).toContainText("Removed 100 ml")
  await expect(card(page)).toContainText(/(?<!\d)150 of 2,800 ml/)
  expect(amounts(server.logs)).toEqual([250, -100])
})

test("a log whose answer is lost counts as logged when today's water has it", async ({
  page,
}) => {
  const server = await mockApi(page)

  server.loseResponses = true
  await page.goto("/")
  await page.getByRole("button", { name: "Add Bottle, 500 ml" }).click()

  await expect(toast(page)).toContainText("Logged 500 ml")
  await expect(card(page)).toContainText(/(?<!\d)500 of 2,800 ml/)

  await toast(page).getByRole("button", { name: "Undo" }).click()

  await expect(card(page)).toContainText(/(?<!\d)0 of 2,800 ml/)
  await expect.poll(() => server.logs).toEqual([])
})

test("a failed log still refreshes today's water", async ({ page }) => {
  const server = await mockApi(page)

  await page.goto("/")
  await expect(card(page)).toContainText(/(?<!\d)0 of 2,800 ml/)

  server.failWrites = true
  server.logs = [{ amountMl: 700, id: "other-device" }]
  await page.getByRole("button", { name: "Add Bottle, 500 ml" }).click()

  await expect(toast(page)).toContainText("Could not save water.")
  await expect(card(page)).toContainText(/(?<!\d)700 of 2,800 ml/)
})

test("activating a container twice at once logs it once", async ({ page }) => {
  const server = await mockApi(page)

  await page.goto("/")
  await page.getByRole("button", { name: "Other containers" }).click()
  await page
    .getByRole("button", { name: /^Glass/ })
    .evaluate((row: HTMLButtonElement) => {
      row.click()
      row.click()
    })

  await expect(card(page)).toContainText(/(?<!\d)250 of 2,800 ml/)
  expect(amounts(server.logs)).toEqual([250])
})

test("the containers sheet takes no more input while it slides out", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/")
  // Slow enough to look at the sheet mid-slide.
  await page.addStyleTag({
    content:
      '[data-slot="sheet-content"][data-state="closed"] { animation-duration: 3s !important; }',
  })
  await page.getByRole("button", { name: "Other containers" }).click()
  await page.getByRole("button", { name: /^Glass/ }).click()

  const sheet = page.locator('[data-slot="sheet-content"]')

  await expect(sheet).toHaveAttribute("data-state", "closed")
  await expect(sheet).toHaveAttribute("inert")
  await expect(sheet).toHaveCount(0)
})

test("an adjustment that fails after leaving Home shows its error", async ({
  page,
}) => {
  const server = await mockApi(page)
  let release = () => {}

  server.failWrites = true
  server.writeGate = new Promise((resolve) => {
    release = resolve
  })
  // Tabs replace each other in the history, so Home needs a deeper screen behind it for the browser's Back.
  await page.goto("/settings/water")
  await page.getByRole("link", { name: /^Containers/ }).click()
  await page.getByRole("link", { name: "Home" }).click()
  await openAdjust(page)
  await adjustForm(page).getByLabel("Amount").pressSequentially("300")

  const sent = page.waitForRequest("**/api/water/logs/*")

  await adjustForm(page).getByRole("button", { name: "Add" }).click()
  await sent
  await page.goBack()
  await expect(adjustForm(page)).toBeHidden()
  release()

  await expect(toast(page)).toContainText("Could not save water.")
})

test("a failed Undo shows its error after leaving Home", async ({ page }) => {
  const server = await mockApi(page)

  await page.goto("/")
  await page.getByRole("button", { name: "Add Bottle, 500 ml" }).click()
  await expect(toast(page)).toContainText("Logged 500 ml")
  await page.getByRole("link", { name: "Settings" }).click()
  await page.getByRole("link", { name: /^Water/ }).click()
  await expect(page.getByRole("switch", { name: "Track water" })).toBeVisible()

  server.failWrites = true
  await toast(page).getByRole("button", { name: "Undo" }).click()

  await expect(toast(page)).toContainText("Could not save water.")
  expect(amounts(server.logs)).toEqual([500])
})

test("returning to the app refreshes today's water", async ({ page }) => {
  const server = await mockApi(page)

  await page.goto("/")
  await expect(card(page)).toContainText(/(?<!\d)0 of 2,800 ml/)

  server.logs = [{ amountMl: 700, id: "other-device" }]
  await page.evaluate(() => window.dispatchEvent(new Event("focus")))

  await expect(card(page)).toContainText(/(?<!\d)700 of 2,800 ml/)
})

test("returning to the app brings the pace to the current time", async ({
  page,
}) => {
  const server = await mockApi(page)
  const pace = page.locator('[data-slot="water-pace"]')

  server.logs = [{ amountMl: 300, id: "log" }]
  await page.clock.install({ time: new Date(2026, 5, 12, 8) })
  await page.goto("/")
  await expect(pace).toHaveText("On pace")

  // The system time moves without running timers, like an app frozen in the background.
  await page.clock.setSystemTime(new Date(2026, 5, 12, 14))
  await page.evaluate(() => window.dispatchEvent(new Event("focus")))

  await expect(pace).toHaveText("1,100 ml behind pace")
})

// Window 07:00 to 21:00 and target 2,800 ml: 200 ml expected per hour.
for (const [when, hour, totalMl, state, text] of [
  ["before the window", 6, 0, "on_pace", "On pace"],
  ["mid-window with enough water", 12, 1000, "on_pace", "On pace"],
  ["mid-window short of water", 12, 400, "behind", "600 ml behind pace"],
  ["after the window", 22, 2000, "behind", "800 ml behind pace"],
  ["once the target is met", 12, 2800, "reached", "Target reached"],
] as const) {
  test(`the pace ${when} reads "${text}"`, async ({ page }) => {
    const server = await mockApi(page)

    server.logs = [{ amountMl: totalMl, id: "log" }]
    await page.clock.setFixedTime(new Date(2026, 5, 12, hour))
    await page.goto("/")

    const pace = page.locator('[data-slot="water-pace"]')

    await expect(pace).toHaveAttribute("data-state", state)
    await expect(pace).toHaveText(text)
  })
}

test("with Water off Home has no card, and turning it on in Settings shows its rows", async ({
  page,
}) => {
  const server = await mockApi(page, false)

  await page.route("**/api/me", (route) => {
    Object.assign(server.user, route.request().postDataJSON(), {
      waterStopTime: "21:00",
      waterTargetMl: 2500,
    })

    return json(route, { user: server.user })
  })
  await page.goto("/")
  await expect(page.locator('[data-slot="card"]').first()).toBeVisible()
  await expect(card(page)).toHaveCount(0)

  await page.getByRole("link", { name: "Settings" }).click()
  await page.getByRole("link", { name: /^Water/ }).click()

  const target = page.getByRole("button", { name: /^Daily target/ })

  await expect(target).toBeHidden()
  await page.getByRole("switch", { name: "Track water" }).click()

  await expect(target).toContainText("2,500 ml")
  await expect(
    page.getByRole("button", { name: /^Stop drinking at/ }),
  ).toContainText("21:00")
  await expect(page.getByRole("link", { name: /^Containers/ })).toContainText(
    "Bottle",
  )
})

test("Suggest fills the target without saving it", async ({ page }) => {
  await mockApi(page)
  await page.goto("/settings/water")
  await page.getByRole("button", { name: /^Daily target/ }).click()

  const form = page.getByRole("dialog", { name: "Daily target" })

  await form.getByRole("button", { name: "Suggest" }).click()
  await expect(form.getByLabel("Daily target")).toHaveValue(/^2,?500$/)
  await form.getByRole("button", { name: "Cancel" }).click()

  await expect(
    page.getByRole("button", { name: /^Daily target/ }),
  ).toContainText("2,800 ml")
})

test("a refused stop time shows the reason next to the field", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/me", (route) =>
    refuse(route, "INVALID_WATER_WINDOW"),
  )
  await page.goto("/settings/water")
  await page.getByRole("button", { name: /^Stop drinking at/ }).click()

  const form = page.getByRole("dialog", { name: "Stop drinking at" })

  await form.getByLabel("Stop drinking at").fill("06:00")
  await form.getByRole("button", { name: "Save" }).click()

  await expect(form.getByRole("alert")).toContainText(
    "The stop time must be after the weigh-in time.",
  )
})

test("containers that fail to load show the error, not an empty list", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/water/containers", (route) => json(route, {}, 500))
  await page.goto("/settings/water/containers")

  await expect(page.getByRole("alert")).toContainText("Could not load water.")
  await expect(page.getByRole("button", { name: "Add container" })).toBeHidden()
})

test.describe("on a phone", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { height: 844, width: 390 },
  })

  test("a failed adjustment shows its error in the sheet, which stays open", async ({
    page,
  }) => {
    const server = await mockApi(page)

    server.failWrites = true
    await page.goto("/")
    await openAdjust(page)
    await adjustForm(page).getByLabel("Amount").pressSequentially("300")
    await adjustForm(page).getByRole("button", { name: "Add" }).click()

    await expect(adjustForm(page).getByRole("alert")).toContainText(
      "Could not save water.",
    )
    await expect(toast(page)).toHaveCount(0)

    // Reopening starts clean.
    await adjustForm(page).getByRole("button", { name: "Cancel" }).click()
    await expect(adjustForm(page)).toBeHidden()
    await openAdjust(page)
    await expect(adjustForm(page).getByLabel("Amount")).toHaveValue("")
    await expect(adjustForm(page).getByRole("alert")).toHaveCount(0)
  })

  test("a form keeps its content while it slides out, but takes no more input", async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto("/settings/water/containers")
    // Slow enough to look at the sheet mid-slide.
    await page.addStyleTag({
      content:
        '[data-slot="form-sheet-content"][data-state="closed"] { animation-duration: 3s !important; }',
    })
    await page.getByRole("button", { name: /^Glass/ }).click()

    const sheet = page.locator('[data-slot="form-sheet-content"]')

    await sheet.getByRole("button", { name: "Cancel" }).click()

    await expect(sheet).toHaveAttribute("data-state", "closed")
    await expect(sheet).toHaveAttribute("inert")
    await expect(sheet).toContainText("Edit container")
    await expect(sheet.locator("#field-container-name")).toHaveValue("Glass")
    await expect(sheet).toHaveCount(0)
  })
})

test("the loading card shows a placeholder for each line and keeps the loaded card's height", async ({
  page,
}) => {
  await mockApi(page)

  let answer = () => {}
  const gate = new Promise<void>((resolve) => {
    answer = resolve
  })

  await page.route("**/api/water/today", async (route) => {
    await gate
    await route.fallback()
  })
  await page.goto("/")

  const skeletons = card(page).locator('[data-slot="skeleton"]')

  // "Ideal now", the total, the pace and the two buttons.
  await expect(skeletons).toHaveCount(5)

  for (const skeleton of await skeletons.all()) {
    await expect(skeleton).toBeVisible()
  }

  const loading = await card(page).boundingBox()

  answer()
  await expect(card(page)).toContainText("of 2,800 ml")

  const loaded = await card(page).boundingBox()

  expect(loading?.height).toBe(loaded?.height)
})

test("Undo of a drink already removed elsewhere counts as done", async ({
  page,
}) => {
  const server = await mockApi(page)

  await page.goto("/")
  await page.getByRole("button", { name: "Add Bottle, 500 ml" }).click()
  await expect(toast(page)).toContainText("Logged 500 ml")

  server.logs = []
  await page.route("**/api/water/logs/*", (route) =>
    json(
      route,
      {
        action: "",
        code: "WATER_LOG_NOT_FOUND",
        message: "",
        name: "NotFoundError",
        statusCode: 404,
      },
      404,
    ),
  )
  await toast(page).getByRole("button", { name: "Undo" }).click()

  await expect(card(page)).toContainText(/(?<!\d)0 of 2,800 ml/)
  await expect(page.getByText("Water log not found.")).toHaveCount(0)
})
