import type { Language } from "../../contracts/auth"
import type { Measurement } from "../../contracts/measurements"
import {
  expect,
  hideMeasurementFields,
  type Page,
  type Route,
  showMeasurementFields,
  signedInEnglishSession,
  test,
} from "./fixtures"
import { expectEntryLoaded } from "./open-entry"

const WIDTHS = [1024, 1280]
const LONG_NOTE =
  "Slept badly after a late dinner with friends, then trained legs early in the morning and skipped breakfast"

test.use({ viewport: { height: 720, width: 1024 } })

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })

function createMeasurement(date: string, overrides: Partial<Measurement> = {}) {
  return {
    alcohol: null,
    bodyFatPercentage: 18.6,
    createdAt: `${date}T12:00:00.000Z`,
    date,
    derived: { bmi: 25, bodyFatKg: null, muscleKg: null },
    disposition: 4,
    energy: null,
    id: `measurement-${date}`,
    jointPain: {},
    musclePercentage: 41.4,
    notes: null,
    offProtocol: null,
    restingMetabolismKcal: 1850,
    sick: null,
    sleepHours: 7.5,
    updatedAt: `${date}T12:00:00.000Z`,
    waistCm: 82.4,
    weightKg: 72.4,
    ...overrides,
  }
}

const AVERAGES = {
  bmi: null,
  bodyFatKg: null,
  bodyFatPercentage: 18.6,
  disposition: 4,
  muscleKg: null,
  musclePercentage: 41.4,
  restingMetabolismKcal: 1850.4,
  sleepHours: 7.5,
  waistCm: 82.4,
  weightKg: 72.7,
}

function createWeek(
  weekStartDate: string,
  weekEndDate: string,
  measurements: Array<ReturnType<typeof createMeasurement>>,
  averages: Partial<typeof AVERAGES> = {},
) {
  return {
    measurements,
    summary: {
      averages: { ...AVERAGES, ...averages },
      isCurrentWeek: false,
      isPartialWeek: false,
      measurementCount: measurements.length,
      recordedDates: measurements.map(({ date }) => date).reverse(),
      weekEndDate,
      weekStartDate,
    },
  }
}

const newestWeek = createWeek("2026-11-09", "2026-11-15", [
  createMeasurement("2026-11-11", {
    notes: LONG_NOTE,
    offProtocol: true,
    sick: true,
  }),
  createMeasurement("2026-11-09", {
    bodyFatPercentage: null,
    disposition: null,
    musclePercentage: null,
    restingMetabolismKcal: null,
    sleepHours: null,
    waistCm: null,
    weightKg: 73,
  }),
])
/** Seven days, so two weeks scroll, across a month end, whose range is the longest. */
const olderWeek = createWeek(
  "2026-10-26",
  "2026-11-01",
  [
    "2026-11-01",
    "2026-10-31",
    "2026-10-30",
    "2026-10-29",
    "2026-10-28",
    "2026-10-27",
    "2026-10-26",
  ].map((date) => createMeasurement(date)),
)
const oldestWeek = createWeek(
  "2026-10-19",
  "2026-10-25",
  olderWeek.measurements.map((measurement, index) =>
    createMeasurement(`2026-10-${25 - index}`, {
      weightKg: measurement.weightKg,
    }),
  ),
)

type HistoryPage = { nextBefore: string | null; weeks: unknown[] }

const ONE_PAGE: HistoryPage[] = [
  { nextBefore: null, weeks: [newestWeek, olderWeek] },
]

/** Mocks the API for History; the response of each request is the next of `pages`, after the failures in `statuses`. */
async function mockHistory(
  page: Page,
  pages: HistoryPage[] = ONE_PAGE,
  statuses: number[] = [],
) {
  const failures = [...statuses]

  await page.clock.setFixedTime(new Date(2026, 10, 13, 12))
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInEnglishSession),
  )
  await page.route("**/api/history/weeks*", (route) => {
    const status = failures.shift() ?? 200
    const before = new URL(route.request().url()).searchParams.get("before")

    if (status !== 200) {
      return json(route, { message: "Failed." }, status)
    }

    const previous = pages.findIndex(({ nextBefore }) => nextBefore === before)

    return json(route, pages[before === null ? 0 : previous + 1])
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
      : json(route, { code: "MEASUREMENT_NOT_FOUND" }, 404)
  })
}

const table = (page: Page) => page.getByRole("table", { name: "History" })
const weeks = (page: Page) => page.locator('[data-slot="history-week"]')
const day = (page: Page, date: string) =>
  table(page).getByRole("row").filter({ hasText: date })
const cells = (page: Page, date: string) => day(page, date).getByRole("cell")

test("every shown metric and the note has a column, under each week's averages", async ({
  page,
}) => {
  await mockHistory(page)
  await showMeasurementFields(page, ["offProtocol", "sick"], "en")
  await page.goto("/history")

  await expect(table(page).getByRole("columnheader")).toHaveText([
    "Day",
    "Weightkg",
    "Body fat%",
    "Muscle%",
    "Waistcm",
    "Metabolismkcal",
    "Sleeph",
    "Mood1–5",
    "Notes",
  ])
  await expect(weeks(page)).toHaveCount(2)

  const averages = weeks(page).first().locator('[data-slot="history-averages"]')

  await expect(averages.getByRole("rowheader")).toContainText("Nov 9–15")
  await expect(averages.getByRole("rowheader")).toContainText(
    "2 of 7 days recorded",
  )
  await expect(averages.getByRole("cell")).toHaveText([
    "Avg. 72.7",
    "Avg. 18.6",
    "Avg. 41.4",
    "Avg. 82.4",
    "Avg. 1,850",
    "Avg. 7.5",
    "Avg. 4.0",
    "",
  ])
  await expect(cells(page, "Wed 11/11")).toHaveText([
    "72.4",
    "18.6",
    "41.4",
    "82.4",
    "1,850",
    "7.5",
    "4",
    `Off-protocol weigh-inSick${LONG_NOTE}`,
  ])
  await expect(cells(page, "Mon 11/09")).toHaveText([
    "73.0",
    ...Array(6).fill("—"),
    "",
  ])
  await expect(page.getByRole("switch")).toHaveCount(0)
})

test("the averages equal the ones on a narrow screen", async ({ page }) => {
  await mockHistory(page)
  await page.addInitScript(() =>
    localStorage.setItem("weekilo-history-view", "detailed"),
  )
  await page.goto("/history")
  await expect(table(page)).toBeVisible()

  const wide = await weeks(page)
    .first()
    .locator('[data-slot="history-averages"] td')
    .allTextContents()

  await page.setViewportSize({ height: 720, width: 1023 })
  await expect(table(page)).toHaveCount(0)
  // The choice made for narrow screens is kept.
  await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "true")

  const narrow = await page
    .locator('[data-slot="history-average-values"]')
    .first()
    .locator("span")
    .allTextContents()

  expect(wide.slice(0, -1).map((text) => text.replace("Avg. ", ""))).toEqual(
    narrow.slice(1),
  )
})

for (const width of WIDTHS) {
  test(`a click anywhere in a row opens the day at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ height: 720, width })
    await mockHistory(page)
    await page.goto("/history")

    for (const cell of [0, 4, 7]) {
      await cells(page, "Wed 11/11").nth(cell).click()
      await expect(page).toHaveURL("/entry?date=2026-11-11")
      await expectEntryLoaded(page)
      // One entry per click, so a single Back returns to History.
      await page.goBack()
      await expect(page).toHaveURL("/history")
    }
  })

  test(`Load more continues the table at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ height: 720, width })
    await mockHistory(page, [
      { nextBefore: "2026-11-09", weeks: [newestWeek] },
      { nextBefore: null, weeks: [olderWeek] },
    ])
    await page.goto("/history")
    await expect(weeks(page)).toHaveCount(1)
    await page.getByRole("button", { name: "Load more" }).click()

    await expect(weeks(page)).toHaveCount(2)
    await expect(table(page)).toHaveCount(1)
    await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0)
  })

  test(`hidden fields have no column at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ height: 720, width })
    await mockHistory(page)
    await hideMeasurementFields(page, ["bodyFatPercentage", "notes"], "en")
    await page.goto("/history")

    await expect(table(page).getByRole("columnheader")).toHaveText([
      "Day",
      "Weightkg",
      "Muscle%",
      "Waistcm",
      "Metabolismkcal",
      "Sleeph",
      "Mood1–5",
    ])
    await expect(cells(page, "Wed 11/11")).toHaveCount(6)
    await expect(page.getByText(LONG_NOTE)).toHaveCount(0)
  })

  test(`empty History offers Log today at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ height: 720, width })
    await mockHistory(page, [{ nextBefore: null, weeks: [] }])
    await page.goto("/history")

    await expect(page.getByText("No measurements yet.")).toBeVisible()
    await expect(table(page)).toHaveCount(0)
    await page
      .getByRole("main")
      .getByRole("button", { name: "Log today" })
      .click()
    await expect(page).toHaveURL("/entry?date=2026-11-13")
  })

  test(`a change saved offline is marked in its day and week at ${width}px`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ height: 720, width })
    await mockHistory(page)
    await page.goto("/history")
    await cells(page, "Mon 11/09").first().click()
    await expectEntryLoaded(page)
    await context.setOffline(true)
    await page.getByRole("textbox", { name: "Notes" }).fill("Written offline")
    await page.getByRole("button", { name: "Update" }).click()
    await expect(page).toHaveURL("/history")

    await expect(cells(page, "Mon 11/09").last()).toHaveText(
      "Waiting to syncWritten offline",
    )
    await expect(weeks(page).first()).toContainText("Updates when synced")
    await expect(weeks(page).nth(1)).not.toContainText("Updates when synced")
    await expect(table(page).locator('[data-slot="pending-mark"]')).toHaveCount(
      1,
    )
  })
}

test("the marks move beside the date while notes are hidden", async ({
  page,
}) => {
  await mockHistory(page)
  await page.route("**/api/auth/session", (route) =>
    json(route, {
      user: {
        ...signedInEnglishSession.user,
        measurementFields: ["offProtocol", "sick"],
      },
    }),
  )
  await page.goto("/history")

  await expect(day(page, "Wed 11/11").getByRole("rowheader")).toHaveText(
    "Wed 11/11Off-protocol weigh-inSick",
  )
})

test("a day opens with the keyboard, clear of the pinned header", async ({
  page,
}) => {
  await mockHistory(page, [
    { nextBefore: null, weeks: [newestWeek, olderWeek, oldestWeek] },
  ])
  await page.goto("/history")

  const dates = table(page).getByRole("button")
  const header = table(page).getByRole("columnheader").first()

  await dates.last().focus()
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press("Shift+Tab")
  }

  const focused = page.locator("button:focus")
  const focusedBox = await focused.boundingBox()
  const headerBox = await header.boundingBox()

  await expect(header).toBeInViewport({ ratio: 1 })
  expect(focusedBox?.y).toBeGreaterThanOrEqual(
    (headerBox?.y ?? 0) + (headerBox?.height ?? 0) - 1,
  )

  await dates.first().focus()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL("/entry?date=2026-11-11")
})

test("the header stays in view while the table scrolls", async ({ page }) => {
  await mockHistory(page, [
    { nextBefore: null, weeks: [newestWeek, olderWeek, oldestWeek] },
  ])
  await page.goto("/history")
  await expect(table(page).getByRole("button").first()).toBeVisible()

  const main = page.getByRole("main")

  await main.evaluate((element) => element.scrollTo(0, 400))

  const mainBox = await main.boundingBox()
  const headerBox = await table(page)
    .getByRole("columnheader")
    .first()
    .boundingBox()

  expect(headerBox?.y).toBe(mainBox?.y)
})

for (const language of ["en", "pt-BR", "es"] satisfies Language[]) {
  for (const units of [
    { lengthUnit: "cm", weightUnit: "kg" },
    { lengthUnit: "in", weightUnit: "lb" },
  ]) {
    test(`the table fits at 1024px in ${language} with ${units.weightUnit}`, async ({
      page,
    }) => {
      const widest = {
        bodyFatPercentage: 38.6,
        disposition: 4.5,
        restingMetabolismKcal: 2850,
        sleepHours: 10.5,
        waistCm: 122.5,
        weightKg: 142.6,
      }
      const widestWeek = createWeek(
        "2026-11-30",
        "2026-12-06",
        [
          createMeasurement("2026-12-02", {
            ...widest,
            disposition: 4,
            notes: LONG_NOTE,
            offProtocol: true,
            sick: true,
          }),
        ],
        widest,
      )

      await mockHistory(page, [{ nextBefore: null, weeks: [widestWeek] }])
      await page.route("**/api/auth/session", (route) =>
        json(route, {
          user: {
            ...signedInEnglishSession.user,
            ...units,
            language,
            measurementFields: [
              ...signedInEnglishSession.user.measurementFields,
              "offProtocol",
              "sick",
            ],
          },
        }),
      )
      await page.goto("/history")
      await expect(page.getByRole("table")).toContainText(LONG_NOTE)

      const { note, overflow, tableRight, contentRight } = await page
        .getByRole("table")
        .evaluate((element) => {
          const main = element.closest("main")!
          const cell = element.querySelector(
            '[data-slot="history-row"] td:last-child',
          )!

          return {
            contentRight: main.getBoundingClientRect().right,
            note: cell.clientWidth,
            overflow: main.scrollWidth - main.clientWidth,
            tableRight: element.getBoundingClientRect().right,
          }
        })

      expect(overflow).toBe(0)
      expect(tableRight).toBeLessThan(contentRight)
      // Room for the marks and the start of the note.
      expect(note).toBeGreaterThanOrEqual(120)
    })
  }
}

/** Holds the history request until the returned function runs; its `fallback()` reaches `mockHistory`. */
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

test("the loading rows have the height of a loaded week", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [olderWeek] }])

  const release = await gateHistory(page)

  await page.goto("/history")
  await expect(table(page)).toHaveAttribute("aria-busy", "true")
  await expect(
    table(page).locator('[data-slot="skeleton"]').first(),
  ).toBeVisible()

  const notesHead = table(page).getByRole("columnheader", { name: "Notes" })
  const loading = await table(page).boundingBox()
  const loadingNotes = await notesHead.boundingBox()

  release()
  await expect(weeks(page)).toHaveCount(1)
  await expect(table(page)).toHaveAttribute("aria-busy", "false")

  const loaded = await table(page).boundingBox()

  expect(loaded?.height).toBe(loading?.height)
  expect(loaded?.y).toBe(loading?.y)
  // The columns are already near their places; their widths depend on the loaded text.
  expect(
    Math.abs(
      ((await notesHead.boundingBox())?.x ?? 0) - (loadingNotes?.x ?? 0),
    ),
  ).toBeLessThan(30)
})

test("a failed load keeps the table's height and can be retried", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [olderWeek] }], [500])
  await page.goto("/history")

  const alert = page.getByRole("alert")

  await expect(alert).toContainText("Could not load the history.")

  const failed = await table(page).boundingBox()

  await alert.getByRole("button", { name: "Try again" }).click()
  await expect(weeks(page)).toHaveCount(1)
  expect((await table(page).boundingBox())?.height).toBe(failed?.height)
})
