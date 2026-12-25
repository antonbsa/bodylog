import type {
  Measurement as ApiMeasurement,
  MeasurementDerivedValues,
} from "../../contracts/measurements"
import {
  expect,
  hideMeasurementFields,
  type Page,
  type Route,
  showMeasurementFields,
  signedInEnglishSession,
  test,
} from "./fixtures"

type Averages = Partial<{
  bodyFatPercentage: number | null
  musclePercentage: number | null
  weightKg: number | null
  restingMetabolismKcal: number | null
  waistCm: number | null
  sleepHours: number | null
  disposition: number | null
}>

function createMeasurement(
  date: string,
  overrides: Partial<ApiMeasurement> = {},
): ApiMeasurement & { derived: MeasurementDerivedValues } {
  return {
    alcohol: null,
    bodyFatPercentage: null,
    createdAt: `${date}T12:00:00.000Z`,
    derived: { bmi: 25, bodyFatKg: null, muscleKg: null },
    disposition: null,
    energy: null,
    jointPain: {},
    id: `measurement-${date}`,
    musclePercentage: null,
    notes: null,
    offProtocol: null,
    sick: null,
    restingMetabolismKcal: null,
    sleepHours: null,
    updatedAt: `${date}T12:00:00.000Z`,
    waistCm: null,
    weightKg: 72.6,
    date,
    ...overrides,
  }
}

type Measurement = ReturnType<typeof createMeasurement>

function createWeek(
  weekStartDate: string,
  weekEndDate: string,
  measurements: Measurement[],
  averages: Averages = {},
) {
  return {
    measurements,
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
        weightKg: null,
        ...averages,
      },
      isCurrentWeek: false,
      isPartialWeek: false,
      measurementCount: measurements.length,
      recordedDates: measurements.map((item) => item.date).reverse(),
      weekEndDate,
      weekStartDate,
    },
  }
}

const newestWeek = createWeek(
  "2026-11-09",
  "2026-11-15",
  [
    createMeasurement("2026-11-11", {
      bodyFatPercentage: 18.6,
      musclePercentage: 41.4,
      notes: "Painmi mal",
      weightKg: 72.4,
    }),
    createMeasurement("2026-11-09", { weightKg: 73 }),
  ],
  { bodyFatPercentage: 18.6, musclePercentage: 41.4, weightKg: 72.7 },
)
const olderWeek = createWeek(
  "2026-11-02",
  "2026-11-08",
  [createMeasurement("2026-11-04", { weightKg: 74.2 })],
  { weightKg: 74.2 },
)
const oldestWeek = createWeek(
  "2026-10-26",
  "2026-11-01",
  [createMeasurement("2026-10-27", { weightKg: 75 })],
  { weightKg: 75 },
)

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })
}

type HistoryPagePayload = { nextBefore: string | null; weeks: unknown[] }

/** Mocks the API for History; `pages` are served in order, and `statuses` can fail the first requests. */
async function mockHistory(
  page: Page,
  pages: HistoryPagePayload[],
  statuses: number[] = [],
) {
  const requested: Array<string | null> = []
  const failures = [...statuses]

  await page.clock.setFixedTime(new Date(2026, 10, 13, 12))
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInEnglishSession),
  )
  await page.route("**/api/history/weeks*", (route) => {
    const before = new URL(route.request().url()).searchParams.get("before")
    const status = failures.shift() ?? 200

    requested.push(before)

    if (status !== 200) {
      return json(route, { message: "Falha ao carregar." }, status)
    }

    return json(route, pages[requested.length - 1] ?? pages[pages.length - 1])
  })
  await page.route("**/api/measurements?*", (route) =>
    json(route, { items: [] }),
  )
  await page.route("**/api/measurements/by-date/*", (route) => {
    const date = new URL(route.request().url()).pathname.split("/").pop()
    const item = [newestWeek, olderWeek]
      .flatMap((week) => week.measurements)
      .find((measurement) => measurement.date === date)

    return item
      ? json(route, { heightCm: 180, item })
      : json(route, { message: "Medida não encontrada." }, 404)
  })

  return requested
}

const weekCards = (page: Page) => page.locator("section[aria-labelledby]")

test("lists weeks newest first with averages, counts and rows", async ({
  page,
}) => {
  await mockHistory(page, [
    { nextBefore: null, weeks: [newestWeek, olderWeek] },
  ])

  await page.goto("/history")

  await expect(page.getByRole("heading", { name: "History" })).toBeVisible()
  await expect(page.locator('[data-slot="history-columns"]')).toHaveText([
    "WeightBody fatMuscle",
    "WeightBody fatMuscle",
  ])
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Nov 9–15",
    "Nov 2–8",
  ])
  await expect(page.locator('[data-slot="history-week-count"]')).toHaveText([
    "2/7",
    "1/7",
  ])

  const first = weekCards(page).first()

  await expect(
    first.locator('[data-slot="history-average-values"]'),
  ).toHaveText("Avg.72.7kg18.6%41.4%")
  await expect(first.locator('[data-slot="history-row"]')).toHaveText([
    "Wed 11/1172.4kg18.6%41.4%Has a note",
    "Mon 11/0973.0kg——",
  ])
  await expect(
    weekCards(page).nth(1).locator('[data-slot="history-average-values"]'),
  ).toHaveText("Avg.74.2kg——")
})

test("only rows with notes carry the note label", async ({ page }) => {
  await mockHistory(page, [
    { nextBefore: null, weeks: [newestWeek, olderWeek] },
  ])

  await page.goto("/history")

  await expect(page.getByText("Has a note")).toHaveCount(1)
  await expect(
    page
      .locator('[data-slot="history-row"]', { hasText: "Wed 11/11" })
      .getByText("Has a note"),
  ).toHaveCount(1)
})

test("notes below the fold leave the document no taller than the window", async ({
  page,
}) => {
  const notedWeek = createWeek(
    "2026-11-02",
    "2026-11-08",
    ["08", "07", "06", "05", "04", "03", "02"].map((day) =>
      createMeasurement(`2026-11-${day}`, { notes: "Slept badly" }),
    ),
  )

  await page.setViewportSize({ height: 400, width: 390 })
  await mockHistory(page, [{ nextBefore: null, weeks: [notedWeek] }])
  await page.goto("/history")

  await expect(page.getByText("Has a note")).toHaveCount(7)
  // The fade-in contains the hidden labels while it runs, which would mask the overflow.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map(({ finished }) => finished)),
  )
  expect(
    await page
      .getByRole("main")
      .evaluate((main) => main.scrollHeight > main.clientHeight),
  ).toBe(true)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    ),
  ).toBe(0)
})

test("rows are at least 44px tall buttons that open edit mode", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [newestWeek] }])

  await page.goto("/history")

  const row = page.getByRole("button", { name: /Wed 11\/11/ })
  const box = await row.boundingBox()

  expect(box?.height).toBeGreaterThanOrEqual(44)

  await row.click()

  await expect(page).toHaveURL("/entry?date=2026-11-11")
  await expect(page.getByText("Editing", { exact: true })).toBeVisible()

  await page.getByRole("button", { name: "Cancel" }).click()
  await expect(page).toHaveURL("/history")
})

test("Load more appends older weeks and disappears on the last page", async ({
  page,
}) => {
  const requested = await mockHistory(page, [
    { nextBefore: "2026-11-02", weeks: [newestWeek] },
    { nextBefore: "2026-10-26", weeks: [olderWeek] },
    { nextBefore: null, weeks: [oldestWeek] },
  ])

  await page.goto("/history")

  const loadMore = page.getByRole("button", { name: "Load more" })

  await expect(weekCards(page)).toHaveCount(1)
  await loadMore.click()
  await expect(weekCards(page)).toHaveCount(2)
  await expect(weekCards(page).nth(1).locator("h2")).toHaveText("Nov 2–8")

  await loadMore.click()
  await expect(weekCards(page)).toHaveCount(3)
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Nov 9–15",
    "Nov 2–8",
    "Oct 26 – Nov 1",
  ])
  await expect(loadMore).toHaveCount(0)
  expect(requested).toEqual([null, "2026-11-02", "2026-10-26"])
})

test("empty history offers Log today", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [] }])

  await page.goto("/history")

  await expect(page.getByText("No measurements yet.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0)

  await page.getByRole("button", { name: "Log today" }).click()

  await expect(page).toHaveURL("/entry?date=2026-11-13")
  await expect(page.getByText("New measurement", { exact: true })).toBeVisible()
})

test("a failed load shows the error with retry and keeps the height", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [newestWeek] }], [500])

  await page.goto("/history")

  const alert = page.getByRole("alert")

  await expect(alert).toContainText("Could not load the history.")

  const reserved = await page
    .getByRole("region", { name: "Week" })
    .locator('[data-slot="history-list"]')
    .boundingBox()

  expect(reserved?.height).toBeGreaterThanOrEqual(320)

  await alert.getByRole("button", { name: "Try again" }).click()

  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Nov 9–15")
  await expect(page.getByRole("alert")).toHaveCount(0)
})

const VIEW_STORAGE_KEY = "weekilo-history-view"
const fullWeek = createWeek(
  "2026-11-09",
  "2026-11-15",
  [
    createMeasurement("2026-11-11", {
      bodyFatPercentage: 18.6,
      disposition: 4,
      musclePercentage: 41.4,
      notes: "Painmi mal",
      restingMetabolismKcal: 1850,
      sleepHours: 7.5,
      waistCm: 82.4,
      weightKg: 72.4,
    }),
    createMeasurement("2026-11-09", { weightKg: 73 }),
  ],
  {
    bodyFatPercentage: 18.6,
    disposition: 4,
    musclePercentage: 41.4,
    restingMetabolismKcal: 1850.4,
    sleepHours: 7.5,
    waistCm: 82.4,
    weightKg: 72.7,
  },
)

const viewSwitch = (page: Page) =>
  page.getByRole("switch", { name: "Detailed view" })

test("one tap anywhere on the switch toggles the view", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])

  await page.goto("/history")

  const toggle = viewSwitch(page)

  await expect(toggle).toHaveAttribute("aria-checked", "false")
  await expect(page.locator('[data-view="detailed"]')).toHaveCount(0)

  await toggle.getByText("Simple").click()
  await expect(toggle).toHaveAttribute("aria-checked", "true")
  await expect(page.locator('[data-view="detailed"]')).toHaveCount(4)

  await toggle.getByText("Simple").click()
  await expect(toggle).toHaveAttribute("aria-checked", "false")

  await toggle.getByText("Detailed").click()
  await expect(toggle).toHaveAttribute("aria-checked", "true")

  await toggle.getByText("Detailed").click()
  await expect(toggle).toHaveAttribute("aria-checked", "false")
  await expect(page.locator('[data-slot="history-row"]').first()).toHaveText(
    "Wed 11/1172.4kg18.6%41.4%Has a note",
  )
})

test("the detailed view is one table line per day with the seven fields", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])

  await page.goto("/history")
  await viewSwitch(page).click()

  await expect(page.locator('[data-slot="history-columns"]')).toHaveText(
    "Wt.kgFat%Musc.%WaistcmMetab.kcalSlp.hMood1–5",
  )
  await expect(page.locator('[data-slot="history-average-values"]')).toHaveText(
    "Avg.72.718.641.482.41,8507.54.0",
  )
  await expect(page.locator('[data-slot="history-row"]')).toHaveText([
    "11/11WedHas a note72.418.641.482.41,8507.54",
    "11/09Mon73.0——————",
  ])
  await expect(
    page
      .locator('[data-slot="history-row"]')
      .first()
      .locator('[data-slot="note-dot"]'),
  ).toHaveCount(1)
})

test("the chosen view survives a reload", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])

  await page.goto("/history")
  await viewSwitch(page).click()
  await page.reload()

  await expect(viewSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(
    page.locator('[data-slot="history-row"][data-view="detailed"]'),
  ).toHaveCount(2)
})

test("an unknown stored view falls back to simple", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])
  await page.addInitScript(
    (key) => localStorage.setItem(key, "compact"),
    VIEW_STORAGE_KEY,
  )

  await page.goto("/history")

  await expect(viewSwitch(page)).toHaveAttribute("aria-checked", "false")
})

test("the view switch works when storage is blocked", async ({ page }) => {
  const errors: string[] = []

  page.on("pageerror", (error) => errors.push(error.message))
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])
  await page.addInitScript(() => {
    const blocked = () => {
      throw new Error("storage blocked")
    }

    Storage.prototype.getItem = blocked
    Storage.prototype.setItem = blocked
    Storage.prototype.removeItem = blocked
  })
  await page.goto("/history")

  await expect(viewSwitch(page)).toHaveAttribute("aria-checked", "false")
  await viewSwitch(page).click()
  await expect(viewSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(
    page.locator('[data-slot="history-row"][data-view="detailed"]'),
  ).toHaveCount(2)
  expect(errors).toEqual([])
})

test("Load more works in the detailed view", async ({ page }) => {
  await mockHistory(page, [
    { nextBefore: "2026-11-02", weeks: [fullWeek] },
    { nextBefore: null, weeks: [olderWeek] },
  ])

  await page.goto("/history")
  await viewSwitch(page).click()
  await page.getByRole("button", { name: "Load more" }).click()

  await expect(weekCards(page)).toHaveCount(2)
  await expect(
    weekCards(page).nth(1).locator('[data-slot="history-row"]'),
  ).toHaveText("11/04Wed74.2——————")
  await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0)
})

test("the view switch shares the title row and fits at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ height: 700, width: 320 })
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])

  await page.goto("/history")

  const title = await page
    .getByRole("heading", { name: "History" })
    .boundingBox()
  const control = await viewSwitch(page).boundingBox()

  expect(title).not.toBeNull()
  expect(control).not.toBeNull()
  expect(control!.x + control!.width).toBeLessThanOrEqual(320)
  expect(control!.x).toBeGreaterThanOrEqual(title!.x + title!.width)
  expect(control!.height).toBeGreaterThanOrEqual(44)
  expect(
    Math.abs(control!.y + control!.height / 2 - (title!.y + title!.height / 2)),
  ).toBeLessThan(8)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320)
})

const wideWeek = createWeek(
  "2026-11-09",
  "2026-11-15",
  [
    createMeasurement("2026-11-11", {
      bodyFatPercentage: 28.6,
      disposition: 5,
      musclePercentage: 41.4,
      notes: "Anotação",
      restingMetabolismKcal: 1850,
      sleepHours: 10.5,
      waistCm: 102.5,
      weightKg: 102.6,
    }),
  ],
  {
    bodyFatPercentage: 28.6,
    disposition: 4.5,
    musclePercentage: 41.4,
    restingMetabolismKcal: 1850,
    sleepHours: 10.5,
    waistCm: 102.5,
    weightKg: 102.6,
  },
)

async function openWideDetailedWeek(page: Page, width: number) {
  await page.setViewportSize({ height: 700, width })
  await mockHistory(page, [{ nextBefore: null, weeks: [wideWeek] }])
  await page.addInitScript(
    (key) => localStorage.setItem(key, "detailed"),
    VIEW_STORAGE_KEY,
  )
  await page.goto("/history")
  await expect(
    page.locator('[data-slot="history-average-values"]'),
  ).toContainText("4.5")
}

test("the detailed table fits at 320px with the widest realistic values", async ({
  page,
}) => {
  await openWideDetailedWeek(page, 320)

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320)

  // Per row: cells whose text overflows or wraps, and neighbours that overlap.
  for (const rowSelector of [
    '[data-slot="history-average-values"]',
    '[data-slot="history-columns"]',
    '[data-slot="history-row"]',
  ]) {
    const problems = await page.evaluate((selector) => {
      const row = document.querySelector(selector) as HTMLElement
      const cells = [...row.children] as HTMLElement[]
      const rowProblems =
        row.scrollWidth > row.clientWidth ? ["row wider than its box"] : []

      return rowProblems.concat(
        cells.flatMap((cell, index) => {
          const box = cell.getBoundingClientRect()
          const next = cells[index + 1]?.getBoundingClientRect()
          const found: string[] = []

          if (cell.scrollWidth > cell.clientWidth)
            found.push(`overflow ${index}`)
          if (box.height > 36) found.push(`wrapped ${index}`)
          if (next && box.right > next.left) found.push(`overlap ${index}`)

          return found
        }),
      )
    }, rowSelector)

    expect(problems, rowSelector).toEqual([])
  }
})

test("the average columns line up with the day columns", async ({ page }) => {
  await openWideDetailedWeek(page, 320)

  const offsets = await page.evaluate(() => {
    const rights = (selector: string) =>
      [...document.querySelector(selector)!.children].map(
        (cell) => cell.getBoundingClientRect().right,
      )
    const average = rights('[data-slot="history-average-values"]')
    const day = rights('[data-slot="history-row"]')

    return average.map((right, index) => right - day[index])
  })

  expect(offsets).toHaveLength(8)
  for (const offset of offsets) {
    expect(Math.abs(offset)).toBeLessThanOrEqual(1)
  }
})

test("the loading placeholder follows the detailed table", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [newestWeek] }], [500])
  await page.addInitScript(
    (key) => localStorage.setItem(key, "detailed"),
    VIEW_STORAGE_KEY,
  )

  await page.goto("/history")

  await expect(page.getByRole("alert")).toBeVisible()
  await page.getByRole("button", { name: "Try again" }).click()
  await expect(
    page.locator('[data-slot="history-row"][data-view="detailed"]'),
  ).toHaveCount(2)
})

/** Holds the history request until `release()`; registered after `mockHistory` so `fallback()` reaches its mock. */
async function gateHistory(page: Page) {
  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  await page.route("**/api/history/weeks*", async (route) => {
    await gate
    await route.fallback()
  })

  return release
}

test("the simple loading placeholder uses skeletons instead of dashes", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [newestWeek] }])

  const release = await gateHistory(page)

  await page.goto("/history")

  const region = page.getByRole("region", { name: "Week" })
  const skeletons = region.locator('[data-slot="skeleton"]')

  await expect(region).toHaveAttribute("aria-busy", "true")
  await expect(
    region.locator('[data-slot="history-row"][data-view="simple"]'),
  ).toHaveCount(5)
  await expect(region).not.toContainText("—")
  await expect(region.locator('[data-slot="history-columns"]')).toHaveText(
    "WeightBody fatMuscle",
  )
  await expect(
    region.locator('[data-slot="history-average-values"]'),
  ).toContainText("Avg.")
  expect(await skeletons.count()).toBeGreaterThan(10)
  for (const skeleton of await skeletons.all()) {
    await expect(skeleton).toHaveAttribute("aria-hidden", "true")
  }

  // The week has fewer rows than the placeholder, so only the average block and a row keep their size.
  const titleHeight = (
    await region.locator('[data-slot="history-week-title"]').boundingBox()
  )?.height
  const averagesHeight = (
    await region.locator('[data-slot="history-average"]').boundingBox()
  )?.height
  const rowHeight = (
    await region.locator('[data-slot="history-row"]').first().boundingBox()
  )?.height

  release()
  await expect(page.getByRole("heading", { name: "Nov 9–15" })).toBeVisible()
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0)
  await expect(page.locator("[aria-busy='true']")).toHaveCount(0)
  // A loaded null field still shows the dash.
  await expect(
    page.locator('[data-slot="history-row"]', { hasText: "Mon 11/09" }),
  ).toHaveText("Mon 11/0973.0kg——")

  const loaded = weekCards(page).first()

  // A taller title would push the whole card down when the data arrives.
  expect(
    Math.abs(
      ((
        await page
          .locator('[data-slot="history-week-title"]')
          .first()
          .boundingBox()
      )?.height ?? 0) - (titleHeight ?? 0),
    ),
  ).toBeLessThan(1)
  expect(
    Math.abs(
      ((await loaded.locator('[data-slot="history-average"]').boundingBox())
        ?.height ?? 0) - (averagesHeight ?? 0),
    ),
  ).toBeLessThan(3)
  expect(
    Math.abs(
      ((await loaded.locator('[data-slot="history-row"]').first().boundingBox())
        ?.height ?? 0) - (rowHeight ?? 0),
    ),
  ).toBeLessThan(3)
})

test("the detailed loading placeholder uses table-shaped skeleton rows", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [newestWeek] }])
  await page.addInitScript(
    (key) => localStorage.setItem(key, "detailed"),
    VIEW_STORAGE_KEY,
  )

  const release = await gateHistory(page)

  await page.goto("/history")

  const region = page.getByRole("region", { name: "Week" })

  await expect(region).toHaveAttribute("aria-busy", "true")
  await expect(
    region.locator('[data-slot="history-row"][data-view="detailed"]'),
  ).toHaveCount(5)
  await expect(region).not.toContainText("—")
  const blocks = region
    .locator('[data-slot="history-row"][data-view="detailed"]')
    .first()
    .locator('[data-slot="skeleton"]')

  await expect(blocks).toHaveCount(8)

  // The date block fits the 36px first column instead of spilling into the next one.
  expect((await blocks.nth(0).boundingBox())?.width).toBeLessThanOrEqual(36)

  release()
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0)
  await expect(page.locator("[aria-busy='true']")).toHaveCount(0)
})

test("the history skeleton is static with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await mockHistory(page, [{ nextBefore: null, weeks: [newestWeek] }])

  const release = await gateHistory(page)

  await page.goto("/history")

  const block = page
    .getByRole("region", { name: "Week" })
    .locator('[data-slot="skeleton"]')
    .first()

  await expect(block).toBeVisible()
  await expect(block).toHaveCSS("animation-name", "none")
  release()
})

test("the simple view leaves out the hidden fat column", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])
  await hideMeasurementFields(page, ["bodyFatPercentage"], "en")
  await page.goto("/history")

  await expect(page.locator('[data-slot="history-columns"]')).toHaveText(
    "WeightMuscle",
  )
  await expect(page.locator('[data-slot="history-row"]').first()).toHaveText(
    "Wed 11/1172.4kg41.4%Has a note",
  )
})

test("the detailed view leaves out hidden columns and refits the grid", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])
  await hideMeasurementFields(page, ["bodyFatPercentage", "waistCm"], "en")
  await page.goto("/history")
  await viewSwitch(page).click()

  await expect(page.locator('[data-slot="history-columns"]')).toHaveText(
    "Wt.kgMusc.%Metab.kcalSlp.hMood1–5",
  )
  await expect(page.locator('[data-slot="history-average-values"]')).toHaveText(
    "Avg.72.741.41,8507.54.0",
  )
  await expect(page.locator('[data-slot="history-row"]')).toHaveText([
    "11/11WedHas a note72.441.41,8507.54",
    "11/09Mon73.0————",
  ])
})

const flaggedWeek = createWeek(
  "2026-11-09",
  "2026-11-15",
  [
    createMeasurement("2026-11-11", {
      bodyFatPercentage: 18.6,
      musclePercentage: 41.4,
      notes: "Painmi mal",
      offProtocol: true,
      sick: true,
      weightKg: 72.4,
    }),
    createMeasurement("2026-11-09", { weightKg: 73 }),
  ],
  { bodyFatPercentage: 18.6, musclePercentage: 41.4, weightKg: 72.7 },
)

test("a flagged day shows the flag icons next to the note in both views", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [flaggedWeek] }])
  await showMeasurementFields(page, ["offProtocol", "sick"], "en")
  await page.goto("/history")

  const rows = page.locator('[data-slot="history-row"]')

  await expect(rows.first()).toContainText("Has a note")
  await expect(rows.first()).toContainText("Off-protocol weigh-in")
  await expect(rows.first()).toContainText("Sick")
  await expect(rows.nth(1)).not.toContainText("Off-protocol weigh-in")
  await expect(rows.nth(1)).not.toContainText("Sick")

  // The slots keep their place, so a day with all three markers fits the row.
  const row = await rows
    .first()
    .evaluate((node) => node.scrollWidth <= node.clientWidth)

  expect(row).toBe(true)

  await viewSwitch(page).click()
  await expect(rows.first()).toContainText("Has a note")
  await expect(rows.first()).toContainText("Off-protocol weigh-in")
  await expect(rows.first()).toContainText("Sick")
  await expect(rows.nth(1)).not.toContainText("Sick")
  await expect(rows.nth(1)).not.toContainText("Off-protocol weigh-in")
})

test("a marker keeps its place on a day that lacks the others", async ({
  page,
}) => {
  const day = (date: string, overrides: Partial<ApiMeasurement>) =>
    createMeasurement(date, { weightKg: 72.4, ...overrides })

  await mockHistory(page, [
    {
      nextBefore: null,
      weeks: [
        createWeek("2026-11-09", "2026-11-15", [
          day("2026-11-11", { notes: "Late", offProtocol: true, sick: true }),
          day("2026-11-10", { offProtocol: true }),
        ]),
      ],
    },
  ])
  await showMeasurementFields(page, ["offProtocol", "sick"], "en")
  await page.goto("/history")

  const flags = page
    .locator('[data-slot="history-row"]')
    .getByText("Off-protocol weigh-in")
    .locator("xpath=preceding-sibling::*[local-name()='svg']")

  await expect(flags).toHaveCount(2)

  const [all, alone] = await Promise.all([
    flags.nth(0).boundingBox(),
    flags.nth(1).boundingBox(),
  ])

  expect(alone?.x).toBe(all?.x)
})

test("a flagged day shows no flag icon while the flags are hidden", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [flaggedWeek] }])
  await page.goto("/history")

  await expect(page.getByText("Has a note")).toHaveCount(1)
  await expect(page.getByText("Off-protocol weigh-in")).toHaveCount(0)
  await expect(page.getByText("Sick")).toHaveCount(0)

  await viewSwitch(page).click()
  await expect(page.locator('[data-slot="history-row"]').first()).toBeVisible()
  await expect(page.getByText("Off-protocol weigh-in")).toHaveCount(0)
  await expect(page.getByText("Sick")).toHaveCount(0)
})

test("only the enabled flag shows its icon", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [flaggedWeek] }])
  await showMeasurementFields(page, ["sick"], "en")
  await page.goto("/history")

  await expect(page.getByText("Sick")).toHaveCount(1)
  await expect(page.getByText("Off-protocol weigh-in")).toHaveCount(0)
})

test("hiding Notas removes the note indicator in both views", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])
  await hideMeasurementFields(page, ["notes"], "en")
  await page.goto("/history")

  const firstRow = page.locator('[data-slot="history-row"]').first()

  await expect(firstRow).toHaveText("Wed 11/1172.4kg18.6%41.4%")
  await expect(page.getByText("Has a note")).toHaveCount(0)

  await viewSwitch(page).click()
  await expect(page.locator('[data-slot="history-row"]').first()).toBeVisible()
  await expect(page.locator('[data-slot="note-dot"]')).toHaveCount(0)
  await expect(page.getByText("Has a note")).toHaveCount(0)
})
