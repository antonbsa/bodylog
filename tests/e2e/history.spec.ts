import {
  expect,
  type Page,
  type Route,
  signedInSession,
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

function createMeasurement(date: string, overrides: object = {}) {
  return {
    bodyFatPercentage: null,
    createdAt: `${date}T12:00:00.000Z`,
    derived: { bmi: 25, bodyFatKg: null, muscleKg: null },
    disposition: null,
    id: `measurement-${date}`,
    musclePercentage: null,
    notes: null,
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
      notes: "Dormi mal",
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

/** Mocks the API for Histórico; `pages` are served in order, and `statuses` can fail the first requests. */
async function mockHistory(
  page: Page,
  pages: HistoryPagePayload[],
  statuses: number[] = [],
) {
  const requested: Array<string | null> = []
  const failures = [...statuses]

  await page.clock.setFixedTime(new Date(2026, 10, 13, 12))
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInSession),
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

  await page.goto("/historico")

  await expect(page.getByRole("heading", { name: "Histórico" })).toBeVisible()
  await expect(page.locator(".hcols")).toHaveText([
    "PesoGorduraMúsculo",
    "PesoGorduraMúsculo",
  ])
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "9–15 nov",
    "2–8 nov",
  ])
  await expect(page.locator(".week-title .num")).toHaveText(["2/7", "1/7"])

  const first = weekCards(page).first()

  await expect(first.locator(".havg-values")).toHaveText(
    "Média72,7kg18,6%41,4%",
  )
  await expect(first.locator(".hrow")).toHaveText([
    "qua 11/1172,4kg18,6%41,4%Com anotação",
    "seg 09/1173,0kg——",
  ])
  await expect(weekCards(page).nth(1).locator(".havg-values")).toHaveText(
    "Média74,2kg——",
  )
})

test("only rows with notes carry the note label", async ({ page }) => {
  await mockHistory(page, [
    { nextBefore: null, weeks: [newestWeek, olderWeek] },
  ])

  await page.goto("/historico")

  await expect(page.getByText("Com anotação")).toHaveCount(1)
  await expect(
    page.locator(".hrow", { hasText: "qua 11/11" }).getByText("Com anotação"),
  ).toHaveCount(1)
})

test("rows are at least 44px tall buttons that open edit mode", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [newestWeek] }])

  await page.goto("/historico")

  const row = page.getByRole("button", { name: /qua 11\/11/ })
  const box = await row.boundingBox()

  expect(box?.height).toBeGreaterThanOrEqual(44)

  await row.click()

  await expect(page).toHaveURL("/registro?data=2026-11-11")
  await expect(page.getByText("Editando medida de 11/11")).toBeVisible()

  await page.getByRole("button", { name: "Cancelar" }).click()
  await expect(page).toHaveURL("/historico")
})

test("Carregar mais appends older weeks and disappears on the last page", async ({
  page,
}) => {
  const requested = await mockHistory(page, [
    { nextBefore: "2026-11-02", weeks: [newestWeek] },
    { nextBefore: "2026-10-26", weeks: [olderWeek] },
    { nextBefore: null, weeks: [oldestWeek] },
  ])

  await page.goto("/historico")

  const loadMore = page.getByRole("button", { name: "Carregar mais" })

  await expect(weekCards(page)).toHaveCount(1)
  await loadMore.click()
  await expect(weekCards(page)).toHaveCount(2)
  await expect(weekCards(page).nth(1).locator("h2")).toHaveText("2–8 nov")

  await loadMore.click()
  await expect(weekCards(page)).toHaveCount(3)
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "9–15 nov",
    "2–8 nov",
    "26 out – 1 nov",
  ])
  await expect(loadMore).toHaveCount(0)
  expect(requested).toEqual([null, "2026-11-02", "2026-10-26"])
})

test("empty history offers Registrar hoje", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [] }])

  await page.goto("/historico")

  await expect(page.getByText("Nenhuma medida ainda.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Carregar mais" })).toHaveCount(
    0,
  )

  await page.getByRole("button", { name: "Registrar hoje" }).click()

  await expect(page).toHaveURL("/registro?data=2026-11-13")
  await expect(page.getByText("Nova medida")).toBeVisible()
})

test("a failed load shows the error with retry and keeps the height", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [newestWeek] }], [500])

  await page.goto("/historico")

  const alert = page.getByRole("alert")

  await expect(alert).toContainText("Não foi possível carregar o histórico.")

  const reserved = await page.locator(".hlist-reserved").boundingBox()

  expect(reserved?.height).toBeGreaterThanOrEqual(320)

  await alert.getByRole("button", { name: "Tentar de novo" }).click()

  await expect(page.getByRole("heading", { level: 2 })).toHaveText("9–15 nov")
  await expect(page.getByRole("alert")).toHaveCount(0)
})

const VIEW_STORAGE_KEY = "bodylog-history-view"
const fullWeek = createWeek(
  "2026-11-09",
  "2026-11-15",
  [
    createMeasurement("2026-11-11", {
      bodyFatPercentage: 18.6,
      disposition: 4,
      musclePercentage: 41.4,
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

test("the detailed view shows the seven fields in day rows and in Média", async ({
  page,
}) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])

  await page.goto("/historico")

  const simple = page.getByRole("radio", { name: "Simples" })
  const detailed = page.getByRole("radio", { name: "Detalhado" })

  await expect(simple).toHaveAttribute("aria-checked", "true")
  await expect(page.locator(".hsub")).toHaveCount(0)

  await detailed.click()

  await expect(detailed).toHaveAttribute("aria-checked", "true")
  await expect(page.locator(".hcols")).toHaveText(
    "PesoGorduraMúsculoMetab.CinturaSonoDisp.",
  )
  await expect(page.locator(".havg-values")).toHaveText(
    "Média72,7kg18,6%41,4%1.850kcal82,4cm7,5h4,0/5",
  )
  await expect(page.locator(".hrow")).toHaveText([
    "qua 11/1172,4kg18,6%41,4%1.850kcal82,4cm7,5h4/5",
    "seg 09/1173,0kg——————",
  ])

  await simple.click()

  await expect(page.locator(".hsub")).toHaveCount(0)
  await expect(page.locator(".hrow").first()).toHaveText(
    "qua 11/1172,4kg18,6%41,4%",
  )
})

test("the chosen view survives a reload", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])

  await page.goto("/historico")
  await page.getByRole("radio", { name: "Detalhado" }).click()
  await page.reload()

  await expect(page.getByRole("radio", { name: "Detalhado" })).toHaveAttribute(
    "aria-checked",
    "true",
  )
  await expect(page.locator(".hsub")).toHaveCount(4)
})

test("an unknown stored view falls back to simple", async ({ page }) => {
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])
  await page.addInitScript(
    (key) => localStorage.setItem(key, "compact"),
    VIEW_STORAGE_KEY,
  )

  await page.goto("/historico")

  await expect(page.getByRole("radio", { name: "Simples" })).toHaveAttribute(
    "aria-checked",
    "true",
  )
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
  await page.goto("/historico")

  await expect(page.getByRole("radio", { name: "Simples" })).toHaveAttribute(
    "aria-checked",
    "true",
  )
  await page.getByRole("radio", { name: "Detalhado" }).click()
  await expect(page.getByRole("radio", { name: "Detalhado" })).toHaveAttribute(
    "aria-checked",
    "true",
  )
  await expect(page.locator(".hsub")).toHaveCount(4)
  expect(errors).toEqual([])
})

test("Carregar mais works in the detailed view", async ({ page }) => {
  await mockHistory(page, [
    { nextBefore: "2026-11-02", weeks: [fullWeek] },
    { nextBefore: null, weeks: [olderWeek] },
  ])

  await page.goto("/historico")
  await page.getByRole("radio", { name: "Detalhado" }).click()
  await page.getByRole("button", { name: "Carregar mais" }).click()

  await expect(weekCards(page)).toHaveCount(2)
  await expect(weekCards(page).nth(1).locator(".hrow")).toHaveText(
    "qua 04/1174,2kg——————",
  )
  await expect(page.getByRole("button", { name: "Carregar mais" })).toHaveCount(
    0,
  )
})

test("the view switch shares the title row and fits at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ height: 700, width: 320 })
  await mockHistory(page, [{ nextBefore: null, weeks: [fullWeek] }])

  await page.goto("/historico")

  const title = await page
    .getByRole("heading", { name: "Histórico" })
    .boundingBox()
  const control = await page
    .getByRole("radiogroup", { name: "Visualização" })
    .boundingBox()

  expect(title).not.toBeNull()
  expect(control).not.toBeNull()
  expect(control!.x + control!.width).toBeLessThanOrEqual(320)
  expect(control!.x).toBeGreaterThanOrEqual(title!.x + title!.width)
  expect(
    Math.abs(control!.y + control!.height / 2 - (title!.y + title!.height / 2)),
  ).toBeLessThan(8)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320)
})

test("the detailed view fits at 320px with the widest realistic values", async ({
  page,
}) => {
  const wideWeek = createWeek(
    "2026-11-09",
    "2026-11-15",
    [
      createMeasurement("2026-11-11", {
        bodyFatPercentage: 28.6,
        disposition: 5,
        musclePercentage: 41.4,
        restingMetabolismKcal: 1850,
        sleepHours: 10.5,
        waistCm: 102.5,
        weightKg: 82.4,
      }),
    ],
    {
      bodyFatPercentage: 28.6,
      disposition: 4.5,
      musclePercentage: 41.4,
      restingMetabolismKcal: 1850,
      sleepHours: 10.5,
      waistCm: 102.5,
      weightKg: 82.4,
    },
  )

  await page.setViewportSize({ height: 700, width: 320 })
  await mockHistory(page, [{ nextBefore: null, weeks: [wideWeek] }])
  await page.addInitScript(
    (key) => localStorage.setItem(key, "detailed"),
    VIEW_STORAGE_KEY,
  )

  await page.goto("/historico")

  await expect(page.locator(".havg-values")).toContainText("4,5/5")
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320)

  // Per cell: how far its box or its text pokes past the container's right edge, and whether it wrapped.
  for (const containerSelector of [".havg", ".hrow"]) {
    const cells = await page.evaluate((selector) => {
      const container = document
        .querySelector(selector)!
        .getBoundingClientRect()

      return [...document.querySelectorAll(`${selector} .hsub .n`)].map(
        (cell) => ({
          boxExcess: cell.getBoundingClientRect().right - container.right,
          height: cell.getBoundingClientRect().height,
          textExcess: cell.scrollWidth - cell.clientWidth,
        }),
      )
    }, containerSelector)

    expect(cells).toHaveLength(4)
    for (const cell of cells) {
      expect(cell.boxExcess).toBeLessThanOrEqual(0)
      expect(cell.textExcess).toBeLessThanOrEqual(0)
      expect(cell.height).toBeLessThanOrEqual(24)
    }
  }
})
