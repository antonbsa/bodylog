import type {
  Measurement as ApiMeasurement,
  MeasurementDerivedValues,
} from "../../types/measurements"
import {
  expect,
  hideMeasurementFields,
  type Page,
  showMeasurementFields,
  type Route,
  signedInSession,
  test,
} from "./fixtures"
import type { Goal } from "../../types/goals"

const TODAY = "2026-06-12"

type Averages = Partial<{
  alcohol: number | null
  bodyFatPercentage: number | null
  disposition: number | null
  energy: number | null
  jointPain: Record<string, number>
  musclePercentage: number | null
  sleepHours: number | null
  waistCm: number | null
  weightKg: number | null
}>

type Week = {
  averages: Averages
  recordedDates: string[]
  weekEndDate: string
  weekStartDate: string
}

const currentWeek = (
  recordedDates: string[],
  averages: Averages = {},
): Week => ({
  averages,
  recordedDates,
  weekEndDate: "2026-06-14",
  weekStartDate: "2026-06-08",
})

const previousWeek = (averages: Averages = {}): Week => ({
  averages,
  recordedDates: [
    "2026-06-01",
    "2026-06-02",
    "2026-06-03",
    "2026-06-04",
    "2026-06-05",
    "2026-06-06",
  ],
  weekEndDate: "2026-06-07",
  weekStartDate: "2026-06-01",
})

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
    offProtocol: null,
    sick: null,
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

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })
}

function toWeek(week: Week, isCurrent: boolean) {
  return {
    averages: {
      bmi: null,
      bodyFatKg: null,
      bodyFatPercentage: null,
      muscleKg: null,
      musclePercentage: null,
      restingMetabolismKcal: null,
      waistCm: null,
      sleepHours: null,
      disposition: null,
      energy: null,
      alcohol: null,
      jointPain: {},
      weightKg: null,
      ...week.averages,
    },
    isCurrentWeek: isCurrent,
    isPartialWeek: isCurrent,
    measurementCount: week.recordedDates.length,
    recordedDates: week.recordedDates,
    weekEndDate: week.weekEndDate,
    weekStartDate: week.weekStartDate,
  }
}

type HomeMocks = {
  current?: Week
  dashboardStatuses?: number[]
  goal?: Goal | null
  measurements?: ReturnType<typeof createMeasurement>[]
  previous?: Week
}

/** Mocks the API for Início with the clock fixed on Friday 2026-06-12; returns request counters. */
async function mockHome(page: Page, mocks: HomeMocks = {}) {
  const current = mocks.current ?? currentWeek([])
  const previous = mocks.previous ?? previousWeek()
  const measurements = mocks.measurements ?? []
  const statuses = [...(mocks.dashboardStatuses ?? [])]
  const counters = { dashboard: 0 }

  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInSession),
  )
  await page.route("**/api/dashboard/weekly", (route) => {
    counters.dashboard += 1

    const status = statuses.shift() ?? 200

    if (status !== 200) {
      return json(route, { message: "Falha ao carregar." }, status)
    }

    return json(route, {
      current: toWeek(current, true),
      previous: toWeek(previous, false),
    })
  })
  await page.route("**/api/goal", (route) =>
    json(route, {
      goal: mocks.goal ?? null,
      startReference: {
        bodyFatPercentage: null,
        musclePercentage: null,
        waistCm: null,
        weightKg: null,
      },
    }),
  )
  await page.route("**/api/measurements?*", (route) => {
    const url = new URL(route.request().url())
    const to = url.searchParams.get("to")
    const items = measurements
      .filter((item) => !to || item.date <= to)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, Number(url.searchParams.get("limit") ?? "30"))

    return json(route, { items })
  })
  await page.route("**/api/measurements/by-date/*", (route) => {
    const date = new URL(route.request().url()).pathname.split("/").pop()
    const item = measurements.find((measurement) => measurement.date === date)

    return item
      ? json(route, { heightCm: 180, item })
      : json(route, { message: "Medida não encontrada." }, 404)
  })

  return counters
}

const todayCard = (page: Page) => page.getByRole("region", { name: "Hoje" })
const weekCard = (page: Page) =>
  page.getByRole("region", { name: "Esta semana" })

test("without today's record the card shows the empty state and opens today's registration", async ({
  page,
}) => {
  await mockHome(page, {
    measurements: [createMeasurement("2026-06-10")],
  })

  await page.goto("/")

  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible()
  await expect(todayCard(page)).toContainText("Hoje · sex, 12 jun")
  await expect(todayCard(page)).toContainText(
    "Sem medida hoje. Última: qua, 10 jun · 72,6 kg.",
  )
  await expect(
    todayCard(page).getByRole("button", { name: "Editar" }),
  ).toHaveCount(0)

  await todayCard(page).getByRole("button", { name: "Registrar hoje" }).click()

  await expect(page).toHaveURL(`/registro?data=${TODAY}`)
  await expect(page.getByText("Nova medida", { exact: true })).toBeVisible()
})

test("without any record the empty state omits the last record line", async ({
  page,
}) => {
  await mockHome(page)

  await page.goto("/")

  await expect(todayCard(page)).toContainText("Sem medida hoje.")
  await expect(todayCard(page)).not.toContainText("Última")
})

test("with today's record the card shows its values and Editar opens edit mode", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY]),
    measurements: [
      createMeasurement(TODAY, {
        bodyFatPercentage: 18.6,
        disposition: 4,
        musclePercentage: 41.4,
        restingMetabolismKcal: 1652,
        sleepHours: null,
        waistCm: 82,
        weightKg: 72.4,
      }),
    ],
  })

  await page.goto("/")

  const card = todayCard(page)

  await expect(card).toContainText("Hoje · sex, 12 jun")
  await expect(card.locator('[data-slot="today-weight"]')).toHaveText("72,4")
  await expect(card.locator('[data-slot="today-mini"]')).toHaveText([
    "Gordura18,6%",
    "Músculo41,4%",
    "Metabolismo1652kcal",
    "Cintura82,0cm",
    "Sono—",
    "Disposição4/5",
  ])
  await expect(
    card.getByRole("button", { name: "Registrar hoje" }),
  ).toHaveCount(0)

  await card.getByRole("button", { name: "Editar" }).click()

  await expect(page).toHaveURL(`/registro?data=${TODAY}`)
  await expect(page.getByText("Editando", { exact: true })).toBeVisible()
})

test("week dots show recorded, missing and future days and mark today", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek(["2026-06-08", "2026-06-10", TODAY]),
  })

  await page.goto("/")

  const days = weekCard(page).locator('[data-slot="week-day"]')

  await expect(days).toHaveText(["S", "T", "Q", "Q", "S", "S", "D"])
  expect(
    await days.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-status")),
    ),
  ).toEqual([
    "recorded",
    "missing",
    "recorded",
    "missing",
    "recorded",
    "future",
    "future",
  ])
  await expect(
    weekCard(page).locator('[data-slot="week-day"][data-today]'),
  ).toHaveCount(1)
  await expect(
    weekCard(page).locator('[data-slot="week-day"][data-today]'),
  ).toHaveText("S")
  await expect(
    weekCard(page).locator('[data-slot="week-day"][data-today]'),
  ).toHaveAttribute("data-status", "recorded")
})

test("the week card shows the count and the previous week comparison line", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek(["2026-06-08", "2026-06-10", TODAY]),
  })

  await page.goto("/")

  await expect(weekCard(page).locator('[data-slot="week-count"]')).toHaveText(
    "3/7",
  )
  await expect(weekCard(page).locator('[data-slot="week-vs"]')).toHaveText(
    "vs 1–7 jun · 6/7",
  )
})

test("rows show weekly averages with neutral chips and Sem comparação", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek(["2026-06-08", TODAY], {
      bodyFatPercentage: 14.2,
      disposition: 4,
      musclePercentage: 44,
      sleepHours: null,
      waistCm: 81,
      weightKg: 73.4,
    }),
    previous: previousWeek({
      bodyFatPercentage: 14.5,
      disposition: 3,
      musclePercentage: 44.04,
      sleepHours: 7,
      waistCm: null,
      weightKg: 73,
    }),
  })

  await page.goto("/")

  const rows = weekCard(page).locator('[data-slot="week-row"]')

  await expect(rows).toHaveText([
    "Peso73,4kgSubiu 0,4 kg",
    "Gordura14,2%Caiu 0,3 p.p.",
    "Músculo44,0%Estável",
    "Cintura81,0cmSem comparação",
    "Sono—Sem comparação",
    "Disposição4,0/5Subiu 1,0 pts",
  ])
})

const loseGoal: Goal = {
  deadline: null,
  endDate: null,
  id: "g1",
  startBodyFatPercentage: 15,
  startDate: "2026-06-01",
  startMusclePercentage: null,
  startWaistCm: null,
  startWeightKg: 80,
  targetBodyFatPercentage: 12,
  targetMusclePercentage: null,
  targetWaistCm: null,
  targetWeightKg: 72,
  toleranceKg: null,
  type: "lose",
  weeklyRateKg: null,
}

const toneWeeks = {
  current: currentWeek(["2026-06-08", TODAY], {
    bodyFatPercentage: 14.2,
    disposition: 4,
    musclePercentage: 44,
    weightKg: 73.4,
  }),
  previous: previousWeek({
    bodyFatPercentage: 14.5,
    disposition: 3,
    musclePercentage: 44.04,
    weightKg: 73,
  }),
}

test("with a goal the chips of targeted metrics are toward or away and the rest stay neutral", async ({
  page,
}) => {
  await mockHome(page, { ...toneWeeks, goal: loseGoal })

  await page.goto("/")

  // Peso rises on Perder, Gordura falls toward its target, Músculo is Estável, Disposição has no target.
  await expect(
    weekCard(page).getByText("Subiu 0,4 kg", { exact: true }),
  ).toHaveAttribute("data-tone", "away")
  await expect(
    weekCard(page).getByText("Caiu 0,3 p.p.", { exact: true }),
  ).toHaveAttribute("data-tone", "toward")
  await expect(
    weekCard(page).getByText("Estável", { exact: true }),
  ).toHaveAttribute("data-tone", "neutral")
  await expect(
    weekCard(page).getByText("Subiu 1,0 pts", { exact: true }),
  ).toHaveAttribute("data-tone", "neutral")
})

test("without a goal every weekly chip is neutral", async ({ page }) => {
  await mockHome(page, toneWeeks)

  await page.goto("/")

  const chips = weekCard(page).locator('[data-slot="week-row"] [data-tone]')

  await expect(chips).toHaveCount(6)
  await expect(
    weekCard(page).locator('[data-tone]:not([data-tone="neutral"])'),
  ).toHaveCount(0)
})

test("a failed goal request leaves the weekly chips neutral", async ({
  page,
}) => {
  await mockHome(page, { ...toneWeeks, goal: loseGoal })
  await page.route("**/api/goal", (route) =>
    json(route, { message: "Falha ao carregar." }, 500),
  )

  await page.goto("/")

  await expect(
    weekCard(page).getByText("Subiu 0,4 kg", { exact: true }),
  ).toHaveAttribute("data-tone", "neutral")
  await expect(
    weekCard(page).locator('[data-tone]:not([data-tone="neutral"])'),
  ).toHaveCount(0)
})

test("a failed weekly request shows a text error with retry inside the card", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY], { weightKg: 73.4 }),
    dashboardStatuses: [500],
  })

  await page.goto("/")

  const error = weekCard(page).getByRole("alert")

  await expect(error).toContainText(
    "Não foi possível carregar o resumo semanal.",
  )

  const before = await weekCard(page).boundingBox()

  await error.getByRole("button", { name: "Tentar de novo" }).click()

  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toContainText("73,4")
  const after = await weekCard(page).boundingBox()

  expect(Math.abs((after?.height ?? 0) - (before?.height ?? 0))).toBeLessThan(2)
})

test("a failed refresh on resume keeps the loaded week card", async ({
  page,
}) => {
  const counters = await mockHome(page, {
    current: currentWeek([TODAY], { weightKg: 73.4 }),
    dashboardStatuses: [200, 500],
  })

  await page.goto("/")

  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toContainText("73,4")

  await page.waitForTimeout(600)
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"))
  })

  await expect.poll(() => counters.dashboard).toBe(2)
  await page.waitForTimeout(300)

  await expect(weekCard(page).getByRole("alert")).toHaveCount(0)
  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toContainText("73,4")
})

test("returning to the foreground refreshes Início and the history", async ({
  page,
}) => {
  let weightKg = 73
  let historyDate = "2026-06-10"
  let dashboardRequests = 0
  let historyRequests = 0

  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInSession),
  )
  await page.route("**/api/dashboard/weekly", (route) => {
    dashboardRequests += 1
    expect(route.request().headers()["cache-control"]).toBe("no-store")

    const week = toWeek(currentWeek([TODAY], { weightKg }), true)

    return json(route, {
      current: week,
      previous: toWeek(previousWeek({ weightKg: 72 }), false),
    })
  })
  await page.route("**/api/measurements/by-date/*", (route) =>
    json(route, { message: "Medida não encontrada." }, 404),
  )
  await page.route("**/api/measurements?*", (route) =>
    json(route, { items: [] }),
  )
  await page.route("**/api/history/weeks*", (route) => {
    historyRequests += 1
    expect(route.request().headers()["cache-control"]).toBe("no-store")

    return json(route, {
      nextBefore: null,
      weeks: [
        {
          measurements: [createMeasurement(historyDate, { weightKg })],
          summary: toWeek(currentWeek([historyDate], { weightKg }), true),
        },
      ],
    })
  })

  await page.goto("/")

  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toContainText("73,0")

  weightKg = 74

  await page.waitForTimeout(600)
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"))
  })

  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toContainText("74,0")
  expect(dashboardRequests).toBeGreaterThanOrEqual(2)

  historyDate = "2026-06-11"

  await page.getByRole("link", { name: "Histórico" }).click()

  await expect(page.getByRole("button", { name: /qui 11\/06/ })).toBeVisible()
  expect(historyRequests).toBeGreaterThanOrEqual(1)

  const requestsBeforeResume = historyRequests
  historyDate = "2026-06-12"

  await page.waitForTimeout(600)
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"))
  })

  await expect(page.getByRole("button", { name: /sex 12\/06/ })).toBeVisible()
  expect(historyRequests).toBeGreaterThan(requestsBeforeResume)
})

/** Holds the Início requests until `release()`; registered after `mockHome` so `fallback()` reaches its mocks. */
async function gateHome(page: Page) {
  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  for (const url of [
    "**/api/measurements/by-date/*",
    "**/api/dashboard/weekly",
  ]) {
    await page.route(url, async (route) => {
      await gate
      await route.fallback()
    })
  }

  return release
}

test("the cards show skeletons instead of dashes while loading, without shifting", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY]),
    measurements: [createMeasurement(TODAY, { sleepHours: null })],
  })

  const release = await gateHome(page)

  await page.goto("/")

  for (const card of [todayCard(page), weekCard(page)]) {
    await expect(card).toHaveAttribute("aria-busy", "true")
    await expect(card).not.toContainText("—")
    await expect(card.locator('[data-slot="skeleton"]').first()).toBeVisible()

    for (const skeleton of await card.locator('[data-slot="skeleton"]').all()) {
      await expect(skeleton).toHaveAttribute("aria-hidden", "true")
    }
  }

  const todayHeight = (await todayCard(page).boundingBox())?.height ?? 0
  const weekHeight = (await weekCard(page).boundingBox())?.height ?? 0

  release()
  await expect(
    todayCard(page).locator('[data-slot="today-weight"]'),
  ).toHaveText("72,6")
  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toBeVisible()
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0)
  await expect(page.locator("[aria-busy='true']")).toHaveCount(0)
  await expect(
    todayCard(page).locator('[data-slot="today-mini"]').nth(4),
  ).toHaveText("Sono—")

  const loadedToday = (await todayCard(page).boundingBox())?.height ?? 0
  const loadedWeek = (await weekCard(page).boundingBox())?.height ?? 0

  expect(Math.abs(loadedToday - todayHeight)).toBeLessThan(3)
  expect(Math.abs(loadedWeek - weekHeight)).toBeLessThan(3)
})

test("the Início skeletons are static with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await mockHome(page)

  const release = await gateHome(page)

  await page.goto("/")

  const block = todayCard(page).locator('[data-slot="skeleton"]').first()

  await expect(block).toBeVisible()
  await expect(block).toHaveCSS("animation-name", "none")
  release()
})

test("Início leaves out the metrics the account hid", async ({ page }) => {
  await mockHome(page, {
    current: currentWeek([TODAY], {
      bodyFatPercentage: 14.2,
      waistCm: 81,
      weightKg: 73.4,
    }),
    measurements: [
      createMeasurement(TODAY, {
        bodyFatPercentage: 18.6,
        disposition: 4,
        musclePercentage: 41.4,
        restingMetabolismKcal: 1652,
        sleepHours: 7,
        waistCm: 82,
        weightKg: 72.4,
      }),
    ],
  })
  await hideMeasurementFields(page, ["bodyFatPercentage", "waistCm"])

  await page.goto("/")

  await expect(todayCard(page).locator('[data-slot="today-mini"]')).toHaveText([
    "Músculo41,4%",
    "Metabolismo1652kcal",
    "Sono7,0h",
    "Disposição4/5",
  ])
  await expect(weekCard(page).locator('[data-slot="week-row"]')).toHaveText([
    /^Peso/,
    /^Músculo/,
    /^Sono/,
    /^Disposição/,
  ])
})

test("Início lists the body-state scales once the account enabled them", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY], { alcohol: 1, energy: 3.5 }),
    previous: previousWeek({ alcohol: 2, energy: 3 }),
  })
  await showMeasurementFields(page, ["energy", "alcohol"])

  await page.goto("/")

  const rows = weekCard(page).locator('[data-slot="week-row"]')

  await expect(rows.filter({ hasText: /^Energia/ })).toHaveText(
    "Energia3,5/5Subiu 0,5 pts",
  )
  await expect(rows.filter({ hasText: /^Álcool/ })).toHaveText(
    "Álcool1,0/3Caiu 1,0 pts",
  )
  await expect(rows.filter({ hasText: /Doente|fora do padrão/ })).toHaveCount(0)
})

test("Início lists a row per joint with a level in either week once joint pain is enabled", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY], { jointPain: { kneeRight: 3, neck: 2 } }),
    previous: previousWeek({ jointPain: { kneeRight: 2 } }),
  })
  await showMeasurementFields(page, ["jointPain"])

  await page.goto("/")

  const rows = weekCard(page).locator('[data-slot="week-row"]')

  await expect(rows.filter({ hasText: /^Dor/ })).toHaveText([
    "Dor · Pescoço2,0/5Sem comparação",
    "Dor · Joelho direito3,0/5Subiu 1,0 pts",
  ])
})

test("Início shows no joint rows while joint pain is hidden", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY], { jointPain: { kneeRight: 3 } }),
    previous: previousWeek(),
  })

  await page.goto("/")

  await expect(
    weekCard(page)
      .locator('[data-slot="week-row"]')
      .filter({ hasText: /^Dor/ }),
  ).toHaveCount(0)
})

test("Início with every optional metric hidden shows only the weight", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY]),
    measurements: [createMeasurement(TODAY, { weightKg: 72.4 })],
  })
  await hideMeasurementFields(page, [
    "bodyFatPercentage",
    "musclePercentage",
    "restingMetabolismKcal",
    "waistCm",
    "sleepHours",
    "disposition",
    "notes",
  ])

  await page.goto("/")

  await expect(
    todayCard(page).locator('[data-slot="today-weight"]'),
  ).toHaveText("72,4")
  await expect(todayCard(page).locator('[data-slot="today-mini"]')).toHaveCount(
    0,
  )
  await expect(weekCard(page).locator('[data-slot="week-row"]')).toHaveCount(1)
})
