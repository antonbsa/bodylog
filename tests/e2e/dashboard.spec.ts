import type {
  Measurement as ApiMeasurement,
  MeasurementDerivedValues,
} from "../../contracts/measurements"
import {
  expect,
  hideMeasurementFields,
  noEventDays,
  type Locator,
  type Page,
  showMeasurementFields,
  type Route,
  signedInEnglishSession,
  test,
} from "./fixtures"
import { JOINT_KEYS } from "../../domain/joints"
import type { WeekEventDays } from "../../contracts/dashboard"
import type { Goal } from "../../contracts/goals"

const TODAY = "2026-06-12"

type Averages = Partial<{
  bodyFatPercentage: number | null
  disposition: number | null
  energy: number | null
  musclePercentage: number | null
  sleepHours: number | null
  waistCm: number | null
  weightKg: number | null
}>

type Week = {
  averages: Averages
  eventDays: Partial<WeekEventDays>
  recordedDates: string[]
  weekEndDate: string
  weekStartDate: string
}

const currentWeek = (
  recordedDates: string[],
  averages: Averages = {},
  eventDays: Partial<WeekEventDays> = {},
): Week => ({
  averages,
  eventDays,
  recordedDates,
  weekEndDate: "2026-06-14",
  weekStartDate: "2026-06-08",
})

const previousWeek = (
  averages: Averages = {},
  eventDays: Partial<WeekEventDays> = {},
): Week => ({
  averages,
  eventDays,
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
    eventDays: { ...noEventDays, ...week.eventDays },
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

/** Mocks the API for Home with the clock fixed on Friday 2026-06-12; returns request counters. */
async function mockHome(page: Page, mocks: HomeMocks = {}) {
  const current = mocks.current ?? currentWeek([])
  const previous = mocks.previous ?? previousWeek()
  const measurements = mocks.measurements ?? []
  const statuses = [...(mocks.dashboardStatuses ?? [])]
  const counters = { dashboard: 0 }

  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInEnglishSession),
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
    const from = url.searchParams.get("from")
    const to = url.searchParams.get("to")
    const items = measurements
      .filter((item) => !from || item.date >= from)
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

const overviewCard = (page: Page) =>
  page.getByRole("region", { name: "Last 7 days" })
const weekCard = (page: Page) => page.getByRole("region", { name: "This week" })

const overviewGoal: Goal = {
  deadline: "2026-07-01",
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

test("an account without records shows Log today and opens today's registration", async ({
  page,
}) => {
  await mockHome(page)

  await page.goto("/")

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible()
  await expect(
    overviewCard(page).locator('[data-slot="overview-weight"]'),
  ).toHaveText("—")
  await expect(overviewCard(page)).toContainText("No measurements yet.")
  await expect(
    overviewCard(page).getByRole("button", { name: "Set a goal" }),
  ).toHaveCount(0)

  await overviewCard(page).getByRole("button", { name: "Log today" }).click()

  await expect(page).toHaveURL(`/entry?date=${TODAY}`)
  await expect(page.getByText("New measurement", { exact: true })).toBeVisible()
})

test("an account without records has no legend button even with a goal", async ({
  page,
}) => {
  await mockHome(page, { goal: overviewGoal })

  await page.goto("/")

  await expect(overviewCard(page)).toContainText("No measurements yet.")
  await expect(
    overviewCard(page).getByRole("button", { name: "How to read this card" }),
  ).toHaveCount(0)
})

test("with records and no goal the card shows the 7-day average and Set a goal opens the goal page", async ({
  page,
}) => {
  await mockHome(page, {
    measurements: [
      createMeasurement(TODAY, { weightKg: 72.4 }),
      createMeasurement("2026-06-10", { weightKg: 73 }),
      // Outside the window: must not count.
      createMeasurement("2026-06-05", { weightKg: 90 }),
    ],
  })

  await page.goto("/")

  const card = overviewCard(page)

  await expect(card).toContainText("Last 7 days")
  await expect(card.locator('[data-slot="overview-weight"]')).toHaveText("72.7")
  await expect(card.getByRole("button", { name: "Log today" })).toHaveCount(0)
  await expect(card.getByRole("button", { name: "Editar" })).toHaveCount(0)
  await expect(card).not.toContainText("Goal")

  await card.getByRole("link", { name: "Set a goal" }).click()

  await expect(page).toHaveURL("/meta")
})

test("a window without records shows a dash but no Log today", async ({
  page,
}) => {
  await mockHome(page, {
    measurements: [createMeasurement("2026-06-01", { weightKg: 72 })],
  })

  await page.goto("/")

  const card = overviewCard(page)

  await expect(card.locator('[data-slot="overview-weight"]')).toHaveText("—")
  await expect(card.getByRole("button", { name: "Log today" })).toHaveCount(0)
  await expect(card).not.toContainText("No measurements yet.")
})

test("with a goal the card shows remaining, status, the track and secondary rows", async ({
  page,
}) => {
  await mockHome(page, {
    goal: overviewGoal,
    measurements: [
      createMeasurement(TODAY, { bodyFatPercentage: 14.5, weightKg: 76.2 }),
      createMeasurement("2026-06-10", { weightKg: 75.8 }),
    ],
  })

  await page.goto("/")

  const card = overviewCard(page)

  await expect(card.locator('[data-slot="overview-weight"]')).toHaveText("76.0")
  await expect(card).toContainText("4.0 kg to go in 19 days")
  await expect(card).toContainText("80.0 kg · 06/01")
  await expect(card).toContainText("72.0 kg · 07/01")
  // The weight track comes first; Body fat's pace gauge carries the same marks
  await expect(
    card.locator('[data-slot="overview-position"]').first(),
  ).toHaveCSS("left", /px$/)
  await expect(card.locator('[data-slot="overview-window"]')).toHaveCount(2)
  await expect(
    card.locator('[data-slot="overview-status"]').first(),
  ).toHaveText("Ahead")
  await expect(
    card.locator('[data-slot="overview-status"]').first(),
  ).toHaveAttribute("data-tone", "toward")

  const secondary = card.locator('[data-slot="overview-secondary"]')

  await expect(secondary).toHaveCount(1)
  await expect(secondary).toContainText("Body fat")
  await expect(secondary).toContainText("max. 12.0 %")
  await expect(secondary).toContainText("14.5")
  await expect(secondary.locator('[data-slot="overview-status"]')).toHaveText(
    "Behind",
  )
  await expect(
    secondary.locator('[data-slot="overview-status"]'),
  ).toHaveAttribute("data-tone", "away")
  await expect(card.getByRole("button", { name: "Set a goal" })).toHaveCount(0)
})

test("the info button opens the legend with the user's own numbers", async ({
  page,
}) => {
  await mockHome(page, {
    goal: overviewGoal,
    measurements: [createMeasurement(TODAY, { weightKg: 76.2 })],
  })

  await page.goto("/")
  await overviewCard(page)
    .getByRole("button", { name: "How to read this card" })
    .click()

  const dialog = page.getByRole("dialog", { name: "How to read this card" })

  await expect(dialog).toContainText("Start: 80.0 kg on 06/01")
  // 76.2 kg is ahead of the window, so the pins number window (2) before you (3)
  const pins = dialog.getByRole("list").first().getByRole("listitem")
  await expect(pins.nth(1)).toContainText("Today's window:")
  await expect(pins.nth(2)).toContainText("You:")
  await expect(dialog).toContainText("Status compares (3) with (2)")
  await expect(dialog).toContainText("Target: 72.0 kg by 07/01")
  const slack = dialog.locator('[data-slot="overview-slack"]')

  await expect(slack).toContainText("Around the value expected for today")
  await expect(slack.getByRole("listitem").first()).toHaveText(
    /^Weight\s*± 0\.3 kg$/,
  )
})

test("a Manter goal reads muscle as a floor and body fat and waist as ceilings", async ({
  page,
}) => {
  await mockHome(page, {
    goal: {
      ...overviewGoal,
      deadline: null,
      startBodyFatPercentage: 16.15,
      startMusclePercentage: 42.76,
      startWaistCm: 83.57,
      targetBodyFatPercentage: 16.5,
      targetMusclePercentage: 42,
      targetWaistCm: 78,
      targetWeightKg: 75,
      toleranceKg: 1,
      type: "maintain",
    },
    measurements: [
      createMeasurement(TODAY, {
        bodyFatPercentage: 16.2,
        musclePercentage: 42.7,
        waistCm: 83.5,
        weightKg: 75.4,
      }),
    ],
  })

  await page.goto("/")

  const rows = overviewCard(page).locator('[data-slot="overview-secondary"]')

  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toContainText("max. 16.5")
  await expect(rows.nth(0).locator('[data-slot="overview-status"]')).toHaveText(
    "In range",
  )
  await expect(rows.nth(1)).toContainText("min. 42.0")
  await expect(rows.nth(1).locator('[data-slot="overview-status"]')).toHaveText(
    "In range",
  )
  await expect(rows.nth(2)).toContainText("max. 78.0")
  await expect(
    rows.nth(2).locator('[data-slot="overview-status"]'),
  ).toHaveCount(0)
  await expect(
    rows.nth(2).locator('[data-slot="overview-distance"]'),
  ).toHaveAttribute("title", "5.5 cm to go")
})

test("a failed request shows the error in the card and Try again reloads it", async ({
  page,
}) => {
  await mockHome(page, {
    measurements: [createMeasurement(TODAY, { weightKg: 72.4 })],
  })

  let failGoal = true

  await page.route("**/api/goal", (route) =>
    failGoal
      ? json(route, { message: "Falha ao carregar." }, 500)
      : route.fallback(),
  )

  await page.goto("/")

  await expect(overviewCard(page).getByRole("alert")).toBeVisible()

  failGoal = false
  await overviewCard(page).getByRole("button", { name: "Try again" }).click()

  await expect(
    overviewCard(page).locator('[data-slot="overview-weight"]'),
  ).toHaveText("72.4")
  await expect(overviewCard(page).getByRole("alert")).toHaveCount(0)
})

test("week dots show recorded, missing and future days and mark today", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek(["2026-06-08", "2026-06-10", TODAY]),
  })

  await page.goto("/")

  const days = weekCard(page).locator('[data-slot="week-day"]')

  await expect(days).toHaveText(["M", "T", "W", "T", "F", "S", "S"])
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
  ).toHaveText("F")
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
    "vs Jun 1–7 · 6/7",
  )
})

test("rows show weekly averages with neutral chips and No comparison", async ({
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
    "Weight73.4kgUp 0.4 kg",
    "Body fat14.2%Down 0.3 p.p.",
    "Muscle44.0%Stable",
    "Waist81.0cmNo comparison",
    "Sleep—No comparison",
    "Mood4.0/5Up 1.0 pts",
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

  // Weight rises on Perder, Body fat falls toward its target, Muscle is Stable, Mood has no target.
  await expect(
    weekCard(page).getByText("Up 0.4 kg", { exact: true }),
  ).toHaveAttribute("data-tone", "away")
  await expect(
    weekCard(page).getByText("Down 0.3 p.p.", { exact: true }),
  ).toHaveAttribute("data-tone", "toward")
  await expect(
    weekCard(page).getByText("Stable", { exact: true }),
  ).toHaveAttribute("data-tone", "neutral")
  await expect(
    weekCard(page).getByText("Up 1.0 pts", { exact: true }),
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
    weekCard(page).getByText("Up 0.4 kg", { exact: true }),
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

  await expect(error).toContainText("Could not load the weekly summary.")

  const before = await weekCard(page).boundingBox()

  await error.getByRole("button", { name: "Try again" }).click()

  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toContainText("73.4")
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
  ).toContainText("73.4")

  await page.waitForTimeout(600)
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"))
  })

  await expect.poll(() => counters.dashboard).toBe(2)
  await page.waitForTimeout(300)

  await expect(weekCard(page).getByRole("alert")).toHaveCount(0)
  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toContainText("73.4")
})

test("returning to the foreground refreshes Home and the history", async ({
  page,
}) => {
  let weightKg = 73
  let historyDate = "2026-06-10"
  let dashboardRequests = 0
  let historyRequests = 0

  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInEnglishSession),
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
  ).toContainText("73.0")

  weightKg = 74

  await page.waitForTimeout(600)
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"))
  })

  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toContainText("74.0")
  expect(dashboardRequests).toBeGreaterThanOrEqual(2)

  historyDate = "2026-06-11"

  await page.getByRole("link", { name: "History" }).click()

  await expect(page.getByRole("button", { name: /Thu 06\/11/ })).toBeVisible()
  expect(historyRequests).toBeGreaterThanOrEqual(1)

  const requestsBeforeResume = historyRequests
  historyDate = "2026-06-12"

  await page.waitForTimeout(600)
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"))
  })

  await expect(page.getByRole("button", { name: /Fri 06\/12/ })).toBeVisible()
  expect(historyRequests).toBeGreaterThan(requestsBeforeResume)
})

/** Holds the Home requests until `release()`; registered after `mockHome` so `fallback()` reaches its mocks. */
async function gateHome(page: Page) {
  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  for (const url of [
    "**/api/measurements?*",
    "**/api/goal",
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
    measurements: [createMeasurement(TODAY, { weightKg: 72.6 })],
  })

  const release = await gateHome(page)

  await page.goto("/")

  for (const card of [overviewCard(page), weekCard(page)]) {
    await expect(card).toHaveAttribute("aria-busy", "true")
    await expect(card).not.toContainText("—")
    await expect(card.locator('[data-slot="skeleton"]').first()).toBeVisible()

    for (const skeleton of await card.locator('[data-slot="skeleton"]').all()) {
      await expect(skeleton).toHaveAttribute("aria-hidden", "true")
    }
  }

  const todayHeight = (await overviewCard(page).boundingBox())?.height ?? 0
  const weekHeight = (await weekCard(page).boundingBox())?.height ?? 0

  release()
  await expect(
    overviewCard(page).locator('[data-slot="overview-weight"]'),
  ).toHaveText("72.6")
  await expect(
    weekCard(page).locator('[data-slot="week-row"]').first(),
  ).toBeVisible()
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0)
  await expect(page.locator("[aria-busy='true']")).toHaveCount(0)

  const loadedToday = (await overviewCard(page).boundingBox())?.height ?? 0
  const loadedWeek = (await weekCard(page).boundingBox())?.height ?? 0

  expect(Math.abs(loadedToday - todayHeight)).toBeLessThan(3)
  expect(Math.abs(loadedWeek - weekHeight)).toBeLessThan(3)
})

test("the Home skeletons are static with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await mockHome(page)

  const release = await gateHome(page)

  await page.goto("/")

  const block = overviewCard(page).locator('[data-slot="skeleton"]').first()

  await expect(block).toBeVisible()
  await expect(block).toHaveCSS("animation-name", "none")
  release()
})

test("Home leaves out the metrics the account hid", async ({ page }) => {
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
  await hideMeasurementFields(page, ["bodyFatPercentage", "waistCm"], "en")

  await page.goto("/")

  await expect(weekCard(page).locator('[data-slot="week-row"]')).toHaveText([
    /^Weight/,
    /^Muscle/,
    /^Sleep/,
    /^Mood/,
  ])
})

test("Home averages energy and counts alcohol in days once the account enabled them", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY], { energy: 3.5 }, { alcohol: 1, sick: 1 }),
    previous: previousWeek({ energy: 3 }, { alcohol: 2 }),
  })
  await showMeasurementFields(page, ["energy", "alcohol"], "en")

  await page.goto("/")

  const rows = weekCard(page).locator('[data-slot="week-row"]')

  await expect(rows.filter({ hasText: /^Energy/ })).toHaveText(
    "Energy3.5/5Up 0.5 pts",
  )
  await expect(rows.filter({ hasText: /^Alcohol/ })).toHaveText(
    "Alcohol1 daylast week: 2",
  )
  // The flag occurred, but its field is off.
  await expect(rows.filter({ hasText: /Sick|Off-protocol/ })).toHaveCount(0)
})

test("Home keeps the alcohol row at 0 days, and shows a flag only when it occurred in either week", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY]),
    previous: previousWeek({}, { offProtocol: 1 }),
  })
  await showMeasurementFields(page, ["alcohol", "offProtocol", "sick"], "en")

  await page.goto("/")

  const rows = weekCard(page).locator('[data-slot="week-row"]')

  await expect(rows.filter({ hasText: /^Alcohol/ })).toHaveText(
    "Alcohol0 dayslast week: 0",
  )
  await expect(rows.filter({ hasText: /^Off-protocol/ })).toHaveText(
    "Off-protocol weigh-in0 dayslast week: 1",
  )
  await expect(rows.filter({ hasText: /^Sick/ })).toHaveCount(0)
})

test("Home counts the days of each joint with pain in either week once joint pain is enabled", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek(
      [TODAY],
      {},
      { jointPain: { kneeRight: { days: 3, highestLevel: 4 } } },
    ),
    previous: previousWeek(
      {},
      {
        jointPain: {
          kneeRight: { days: 4, highestLevel: 5 },
          neck: { days: 2, highestLevel: 3 },
        },
      },
    ),
  })
  await showMeasurementFields(page, ["jointPain"], "en")

  await page.goto("/")

  const rows = weekCard(page).locator('[data-slot="week-row"]')

  await expect(rows.filter({ hasText: /^Pain/ })).toHaveText([
    "Pain · Neck0 dayslast week: 2",
    "Pain · Right knee3 days · up to 4/5last week: 4",
  ])
})

for (const language of ["en", "pt-BR", "es"] as const) {
  test(`every event row fits at 320px in ${language}`, async ({ page }) => {
    const pain = { days: 7, highestLevel: 5 }
    const eventDays: Partial<WeekEventDays> = {
      alcohol: 7,
      jointPain: Object.fromEntries(JOINT_KEYS.map((joint) => [joint, pain])),
      offProtocol: 7,
      sick: 7,
    }

    await page.setViewportSize({ height: 800, width: 320 })
    await mockHome(page, {
      current: currentWeek([TODAY], {}, eventDays),
      previous: previousWeek({}, eventDays),
    })
    await showMeasurementFields(
      page,
      ["alcohol", "jointPain", "offProtocol", "sick"],
      language,
    )

    await page.goto("/")

    const rows = page.locator('[data-slot="week-row"]')
    const eventRows = rows.filter({
      has: page.locator(
        '[data-metric-icon^="jointPain"], [data-metric-icon="alcohol"], [data-metric-icon="offProtocol"], [data-metric-icon="sick"]',
      ),
    })

    await expect(eventRows).toHaveCount(JOINT_KEYS.length + 3)

    // The row has a fixed height, so a wrapped line would spill over its padding.
    const spills = await eventRows.evaluateAll((items) =>
      items
        .filter((item) => {
          const content = item.firstElementChild!

          return (
            content.scrollWidth > content.clientWidth ||
            content.getBoundingClientRect().height > 49
          )
        })
        .map((item) => item.textContent),
    )

    expect(spills).toEqual([])
  })
}

test("Home shows no joint rows while joint pain is hidden", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek(
      [TODAY],
      {},
      { jointPain: { kneeRight: { days: 1, highestLevel: 3 } } },
    ),
    previous: previousWeek(),
  })

  await page.goto("/")

  await expect(
    weekCard(page)
      .locator('[data-slot="week-row"]')
      .filter({ hasText: /^Pain/ }),
  ).toHaveCount(0)
})

test("Home with every optional metric hidden shows only the weight", async ({
  page,
}) => {
  await mockHome(page, {
    current: currentWeek([TODAY]),
    measurements: [createMeasurement(TODAY, { weightKg: 72.4 })],
  })
  await hideMeasurementFields(
    page,
    [
      "bodyFatPercentage",
      "musclePercentage",
      "restingMetabolismKcal",
      "waistCm",
      "sleepHours",
      "disposition",
      "notes",
    ],
    "en",
  )

  await page.goto("/")

  await expect(
    overviewCard(page).locator('[data-slot="overview-weight"]'),
  ).toHaveText("72.4")
  await expect(weekCard(page).locator('[data-slot="week-row"]')).toHaveCount(1)
})

/** Each metric icon's center matches the center of the capital letters on its label's first line. */
async function expectIconsLevelWithText(scope: Locator) {
  const offsets = await scope
    .locator("[data-metric-icon]")
    .evaluateAll((icons) =>
      icons.map((icon) => {
        const text = document.createElement("span")
        const capital = document.createElement("span")

        // An empty inline-block stands on the baseline, so this one covers the height of a capital.
        capital.style.cssText = "display: inline-block; height: 1cap"
        icon.after(text)
        text.append(capital, text.nextSibling!)

        const [iconBox, capitalBox] = [icon, capital].map((element) =>
          element.getBoundingClientRect(),
        )

        return Math.abs(
          iconBox.top +
            iconBox.height / 2 -
            (capitalBox.top + capitalBox.height / 2),
        )
      }),
    )

  expect(offsets.length).toBeGreaterThan(0)
  expect(Math.max(...offsets)).toBeLessThan(0.1)
}

for (const width of [320, 360]) {
  test(`three secondary tiles hold the metric icon, the status and the unit at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ height: 800, width })
    await mockHome(page, {
      goal: {
        ...overviewGoal,
        startMusclePercentage: 40,
        startWaistCm: 110,
        targetMusclePercentage: 43,
        targetWaistCm: 98,
      },
      measurements: [
        createMeasurement(TODAY, {
          bodyFatPercentage: 14.5,
          musclePercentage: 41.2,
          waistCm: 102.5,
          weightKg: 76.2,
        }),
      ],
    })
    await page.goto("/")

    const tiles = overviewCard(page).locator('[data-slot="overview-secondary"]')

    await expect(tiles).toHaveCount(3)
    await expect(tiles.nth(2)).toContainText("102.5 cm")
    await expect(tiles.nth(2)).toContainText("max. 98.0")
    await expect(tiles.nth(2)).not.toContainText("max. 98.0 cm")
    await expect(tiles.nth(2).locator("[data-metric-icon]")).toHaveAttribute(
      "data-metric-icon",
      "waistCm",
    )

    await expectIconsLevelWithText(tiles)

    // Text wider than its tile paints over the next one without any scroll, so compare the edges.
    const overflow = await tiles.evaluateAll((elements) =>
      elements.map(
        (tile) =>
          Math.max(
            ...[...tile.querySelectorAll("span")].map((child) => {
              const range = document.createRange()

              range.selectNodeContents(child)

              return range.getBoundingClientRect().right
            }),
          ) - tile.getBoundingClientRect().right,
      ),
    )

    expect(Math.max(...overflow)).toBeLessThanOrEqual(0)

    // The unit of a three-digit waist wraps, which must not push its target below the others.
    const targetTops = await tiles.evaluateAll((elements) =>
      elements.map(
        (tile) => tile.lastElementChild?.getBoundingClientRect().top,
      ),
    )

    expect(new Set(targetTops).size).toBe(1)
  })
}

test("each row of the week names its metric with an icon", async ({ page }) => {
  await mockHome(page, {
    measurements: [createMeasurement(TODAY, { weightKg: 72.4 })],
  })
  await page.goto("/")

  const rows = weekCard(page).locator('[data-slot="week-row"]')

  await expect(rows.first()).toContainText("Weight")
  await expect(rows.locator("[data-metric-icon]")).toHaveCount(
    await rows.count(),
  )
  await expect(rows.locator("[data-metric-icon]").first()).toHaveCSS(
    "height",
    "14px",
  )
  await expectIconsLevelWithText(rows)

  // On half a pixel the browser rounds the text and the icon in opposite directions.
  const labelOffset = await rows
    .first()
    .evaluate(
      (row) =>
        row
          .querySelector("[data-metric-icon]")!
          .parentElement!.getBoundingClientRect().top -
        row.getBoundingClientRect().top,
    )

  expect(labelOffset % 1).toBe(0)
})
