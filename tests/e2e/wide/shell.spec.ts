import {
  expect,
  type Locator,
  type Page,
  type Route,
  showMeasurementFields,
  signedInEnglishSession,
  test,
} from "../fixtures"
import { expectEntryLoaded, openEntry } from "../open-entry"

const NARROW = { height: 720, width: 1023 }
const WIDE = { height: 720, width: 1024 }
const WIDER = { height: 720, width: 1280 }

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })

function createMeasurement(date: string) {
  return {
    alcohol: null,
    bodyFatPercentage: null,
    createdAt: `${date}T12:00:00.000Z`,
    date,
    derived: { bmi: 25, bodyFatKg: null, muscleKg: null },
    disposition: null,
    energy: null,
    id: `measurement-${date}`,
    jointPain: {},
    musclePercentage: null,
    notes: null,
    offProtocol: null,
    restingMetabolismKcal: null,
    sick: null,
    sleepHours: null,
    updatedAt: `${date}T12:00:00.000Z`,
    waistCm: null,
    weightKg: 72.6,
  }
}

/** Weeks of seven records, enough for History to scroll. */
const WEEKS = ["2026-11-02", "2026-10-26", "2026-10-19"].map((start) => {
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(`${start}T12:00:00Z`)

    day.setUTCDate(day.getUTCDate() + index)

    return day.toISOString().slice(0, 10)
  })

  return {
    measurements: [...days].reverse().map(createMeasurement),
    summary: {
      averages: {
        bmi: null,
        bodyFatKg: null,
        bodyFatPercentage: null,
        disposition: null,
        muscleKg: null,
        musclePercentage: null,
        restingMetabolismKcal: null,
        sleepHours: null,
        waistCm: null,
        weightKg: 72.6,
      },
      isCurrentWeek: false,
      isPartialWeek: false,
      measurementCount: 7,
      recordedDates: days,
      weekEndDate: days[6],
      weekStartDate: start,
    },
  }
})

const TODAY = "2026-11-13"
const EDITED_DATE = "2026-10-22"

async function mockApi(
  page: Page,
  { failPut = false, hasToday = false, waterEnabled = false } = {},
) {
  await page.clock.setFixedTime(new Date(2026, 10, 13, 12))
  await page.route("**/api/auth/session", (route) =>
    json(route, {
      user: {
        ...signedInEnglishSession.user,
        ...(waterEnabled && {
          waterEnabled,
          waterStopTime: "22:00",
          waterTargetMl: 2000,
        }),
      },
    }),
  )
  await page.route("**/api/water/containers", (route) =>
    json(route, {
      items: [
        { capacityMl: 500, id: "c1", isDefault: true, name: "Bottle" },
        { capacityMl: 250, id: "c2", isDefault: false, name: "Glass" },
      ],
    }),
  )
  await page.route("**/api/water/today", (route) =>
    json(route, { date: TODAY, logs: [], totalMl: 0 }),
  )
  await page.route("**/api/history/weeks*", (route) =>
    json(route, { nextBefore: null, weeks: WEEKS }),
  )
  await page.route("**/api/measurements?*", (route) =>
    json(route, { items: [] }),
  )
  await page.route("**/api/measurements/by-date/*", (route) => {
    const date = new URL(route.request().url()).pathname.split("/").pop() ?? ""
    const isStored = date === EDITED_DATE || (hasToday && date === TODAY)
    const method = route.request().method()

    if (method === "PUT") {
      return failPut
        ? json(route, { code: "INTERNAL_SERVER_ERROR" }, 500)
        : json(route, { item: createMeasurement(date) })
    }

    return isStored
      ? json(route, { heightCm: 180, item: createMeasurement(date) })
      : json(route, { code: "MEASUREMENT_NOT_FOUND" }, 404)
  })
  await page.route("**/api/measurements/measurement-*", (route) =>
    json(route, { ok: true }),
  )
  await page.route("**/api/goal*", (route) =>
    json(route, {
      goal: null,
      minStart: null,
      startReference: {
        bodyFatPercentage: null,
        musclePercentage: null,
        waistCm: null,
        weightKg: 76,
      },
    }),
  )
}

const sidebar = (page: Page) => page.locator('[data-slot="sidebar"]')
const tabBar = (page: Page) => page.locator('[data-slot="tab-bar"]')
const item = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name })
const mainScrollTop = (page: Page) =>
  page.getByRole("main").evaluate((element) => element.scrollTop)

test("the sidebar replaces the tab bar from 1024px", async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize(NARROW)
  await page.goto("/")
  await expect(tabBar(page)).toBeVisible()
  await expect(sidebar(page)).toHaveCount(0)

  for (const size of [WIDE, WIDER]) {
    await page.setViewportSize(size)
    await expect(sidebar(page)).toBeVisible()
    await expect(tabBar(page)).toHaveCount(0)
    await expect(
      page
        .getByRole("navigation", { name: "Main navigation" })
        .getByRole("link"),
    ).toHaveText(["Home", "History", "Settings"])
  }
})

test("sidebar targets are at least 44px and the current screen is marked", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/settings/fields")

  for (const link of await sidebar(page).getByRole("link").all()) {
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44)
  }

  await expect(item(page, "Settings")).toHaveAttribute("aria-current", "page")
  await item(page, "Settings").click()
  await expect(page).toHaveURL("/settings")
})

test("the name with the logo goes Home, and scrolls it to the top when already there", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/history")

  const brand = sidebar(page).getByRole("link", { name: "Weekilo" })

  await expect(brand.locator("svg")).toBeVisible()
  await brand.click()
  await expect(page).toHaveURL("/")

  await page.setViewportSize({ height: 200, width: 1024 })
  await page.getByRole("main").evaluate((main) => main.scrollTo(0, 100))
  await expect.poll(() => mainScrollTop(page)).toBeGreaterThan(0)
  await brand.click()
  await expect.poll(() => mainScrollTop(page)).toBe(0)
  await page.goBack()
  await expect(page).toHaveURL("/history")
})

for (const { hasToday, name } of [
  { hasToday: false, name: "Log today" },
  { hasToday: true, name: "Edit today" },
]) {
  test(`the sidebar button reads "${name}" and opens Entry without the sidebar`, async ({
    page,
  }) => {
    await mockApi(page, { hasToday })
    await page.goto("/")
    await sidebar(page).getByRole("link", { name }).click()

    await expect(page).toHaveURL(`/entry?date=${TODAY}`)
    await expectEntryLoaded(page)
    await expect(sidebar(page)).toHaveCount(0)
  })
}

test("the sync status shows in the sidebar only when there is something to say", async ({
  context,
  page,
}) => {
  await mockApi(page)
  await page.goto("/")

  const status = sidebar(page).getByRole("status")

  await expect(status).toBeEmpty()
  await context.setOffline(true)
  await expect(status).toContainText("Offline")
})

test("Back walks the visited screens, and the current item adds no entry", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/")
  await item(page, "History").click()
  await expect(page).toHaveURL("/history")
  await item(page, "History").click()
  await item(page, "Settings").click()
  await expect(page).toHaveURL("/settings")

  await page.goBack()
  await expect(page).toHaveURL("/history")
  await page.goBack()
  await expect(page).toHaveURL("/")
})

/** Opens the edited day from the end of History and returns where the list was scrolled to. */
async function openDayFromHistory(page: Page) {
  await page.goto("/")
  await item(page, "History").click()

  const row = page.locator('[data-slot="history-row"]').filter({
    hasText: "10/22",
  })

  await row.scrollIntoViewIfNeeded()

  const scrollTop = await mainScrollTop(page)

  expect(scrollTop).toBeGreaterThan(0)
  await row.click()
  await expect(page).toHaveURL(`/entry?date=${EDITED_DATE}`)
  await expectEntryLoaded(page)

  return scrollTop
}

/** Replaces the value of a filled masked field, which appends digits and ignores `fill`. It deletes digit by digit, because the field moves the caret to the end a moment after a click and would drop a selection. */
async function retype(field: Locator, digits: string) {
  await field.click()

  const filled = (await field.inputValue()).replace(/\D/g, "")

  for (let count = filled.length; count > 0; count -= 1) {
    await field.press("Backspace")
  }

  await expect(field).toHaveValue("")
  await field.pressSequentially(digits)
}

const weightField = (page: Page) =>
  page.getByRole("textbox", { name: "Weight" })

const LEAVE_ENTRY = {
  Cancel: (page: Page) => page.getByRole("button", { name: "Cancel" }).click(),
  "a double click on Cancel": (page: Page) =>
    page.getByRole("button", { name: "Cancel" }).dblclick(),
  deleting: async (page: Page) => {
    await page.getByRole("button", { name: "Delete measurement" }).click()
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete" })
      .click()
  },
  "going back": (page: Page) => page.goBack(),
  saving: async (page: Page) => {
    await retype(weightField(page), "731")
    await page.getByRole("button", { name: "Update" }).click()
  },
}

for (const [name, leave] of Object.entries(LEAVE_ENTRY)) {
  test(`${name} in Entry returns to History where it was scrolled to`, async ({
    page,
  }) => {
    await mockApi(page)

    const scrollTop = await openDayFromHistory(page)

    await leave(page)
    await expect(page).toHaveURL("/history")
    expect(await mainScrollTop(page)).toBe(scrollTop)

    // Entry left the way back, so Home is right behind.
    await page.goBack()
    await expect(page).toHaveURL("/")
  })
}

test("changing the date in Entry keeps the way back to the origin", async ({
  page,
}) => {
  await mockApi(page)
  await openDayFromHistory(page)
  await page.getByRole("button", { name: "Previous day" }).click()
  await expect(page).toHaveURL("/entry?date=2026-10-21")
  await page.getByRole("button", { name: "Cancel" }).click()

  await expect(page).toHaveURL("/history")
})

test("Cancel with unsaved edits asks once and goes back on Discard", async ({
  page,
}) => {
  await mockApi(page)
  await openDayFromHistory(page)
  await retype(weightField(page), "731")

  const dialog = page.getByRole("alertdialog", { name: "Discard changes?" })

  await page.getByRole("button", { name: "Cancel" }).click()
  await dialog.getByRole("button", { name: "Keep editing" }).click()
  await expect(dialog).toHaveCount(0)
  await page.getByRole("button", { name: "Cancel" }).click()
  await dialog.getByRole("button", { name: "Discard" }).click()

  await expect(page).toHaveURL("/history")
  await expect(dialog).toHaveCount(0)
})

test("a deep link to Entry leaves for Home", async ({ page }) => {
  await mockApi(page)
  await openEntry(page, EDITED_DATE)
  await page.getByRole("button", { name: "Cancel" }).click()

  await expect(page).toHaveURL("/")
})

test("Goal returns to the screen it was opened from", async ({ page }) => {
  await mockApi(page)
  await page.goto("/")
  await item(page, "Settings").click()
  await page.getByRole("button", { name: /^Goal/ }).click()
  await expect(page).toHaveURL("/meta")
  await expect(sidebar(page)).toHaveCount(0)
  await page.getByRole("button", { name: "Cancel" }).click()
  await expect(page).toHaveURL("/settings")

  await page.goBack()
  await expect(page).toHaveURL("/")
})

test("crossing the limit keeps unsaved edits in Entry", async ({ page }) => {
  await mockApi(page)
  await openEntry(page, EDITED_DATE)

  const weight = weightField(page)

  await retype(weight, "731")

  for (const size of [NARROW, WIDER]) {
    await page.setViewportSize(size)
    await expect(weight).toHaveValue("73.1")
  }
})

test("crossing the limit keeps the screen and an open form", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/settings/preferences")
  await page.getByRole("button", { name: /^Height/ }).click()

  const height = page.getByRole("dialog").getByRole("textbox")

  await retype(height, "181")
  await page.setViewportSize(NARROW)
  await expect(tabBar(page)).toBeVisible()
  await expect(height).toHaveValue("181")
  await expect(page).toHaveURL("/settings/preferences")
})

test("toasts clear the sidebar and the Entry footer", async ({ page }) => {
  await mockApi(page)
  await openDayFromHistory(page)
  await LEAVE_ENTRY.saving(page)

  const toast = page.locator('[data-slot="toast"]')
  const box = await toast.boundingBox()
  const sidebarBox = await sidebar(page).boundingBox()

  expect(box?.x).toBeGreaterThan(
    (sidebarBox?.x ?? 0) + (sidebarBox?.width ?? 0),
  )
})

test("a failed save shows its toast above the Entry footer", async ({
  page,
}) => {
  await mockApi(page, { failPut: true })
  await openDayFromHistory(page)
  await LEAVE_ENTRY.saving(page)

  const toast = await page.getByRole("alert").boundingBox()
  const footer = await page.locator("footer").boundingBox()

  expect((toast?.y ?? 0) + (toast?.height ?? 0)).toBeLessThan(footer?.y ?? 0)
  await expect(page).toHaveURL(`/entry?date=${EDITED_DATE}`)
})

const layer = (page: Page, name: string) => page.getByRole("dialog", { name })

const POPOVERS = [
  {
    name: "Entry's calendar",
    path: `/entry?date=${TODAY}`,
    title: "Choose a date",
    trigger: (page: Page) => page.getByRole("button", { name: /calendar$/ }),
  },
  {
    name: "a Settings choice",
    path: "/settings/preferences",
    title: "Theme",
    trigger: (page: Page) => page.getByRole("button", { name: /^Theme/ }),
  },
  {
    name: "the container list",
    path: "/",
    title: "Add water",
    trigger: (page: Page) =>
      page.getByRole("button", { name: "Other containers" }),
  },
]

for (const size of [NARROW, WIDE, WIDER]) {
  for (const { name, path, title, trigger } of POPOVERS) {
    test(`${name} opens in a ${size === NARROW ? "sheet" : "popover"} at ${size.width}px and gives focus back`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      await mockApi(page, { waterEnabled: true })
      await page.goto(path)

      const popover = layer(page, title)

      for (const close of [
        () => page.keyboard.press("Escape"),
        () => page.mouse.click(size.width - 5, 5),
      ]) {
        await trigger(page).click()
        await expect(popover).toHaveAttribute(
          "data-layout",
          size === NARROW ? "sheet" : "popover",
        )
        await expect(popover).toBeInViewport({ ratio: 1 })
        await close()
        await expect(popover).toHaveCount(0)
        await expect(trigger(page)).toBeFocused()
      }
    })
  }
}

test("choosing in a popover applies the choice and closes it", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/settings/preferences")

  const theme = page.getByRole("button", { name: /^Theme/ })

  await theme.click()
  await layer(page, "Theme").getByRole("radio", { name: "Dark" }).click()
  await expect(layer(page, "Theme")).toHaveCount(0)
  await expect(theme).toContainText("Dark")
})

test("the joint picker opens in a centered dialog", async ({ page }) => {
  await mockApi(page)
  await showMeasurementFields(page, ["jointPain"], "en")
  await openEntry(page, TODAY)
  await page.getByRole("button", { name: "Choose joints" }).click()

  const picker = page.locator('[data-slot="sheet-content"]')

  await expect(picker).toHaveAttribute("data-layout", "dialog")
  await expect(picker).toBeInViewport({ ratio: 1 })
  await picker.getByRole("button", { name: "Done" }).click()
  await expect(picker).toHaveCount(0)
})

test("a list of the import preview opens in a centered dialog", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/import/csv/preview", (route) =>
    json(route, {
      counts: { created: 0, invalid: 0, noMeasurement: 0, updated: 1 },
      ignoredColumns: [],
      invalidRows: [],
      period: { from: EDITED_DATE, to: EDITED_DATE },
      updatedDates: [EDITED_DATE],
    }),
  )
  await page.goto("/settings/data")
  await page.locator('input[type="file"]').setInputFiles({
    buffer: Buffer.from("Data,Peso\n22/10/2026,72.6\n"),
    mimeType: "text/csv",
    name: "history.csv",
  })
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /1 date/ })
    .click()

  const list = page.locator('[data-slot="sheet-content"]')

  await expect(list).toHaveAttribute("data-layout", "dialog")
  await list.getByRole("button", { name: "Close" }).click()
  await expect(list).toHaveCount(0)
  await expect(page.getByRole("dialog")).toBeVisible()
})
