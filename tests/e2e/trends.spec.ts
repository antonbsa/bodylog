import {
  expect,
  hideMeasurementFields,
  showMeasurementFields,
  type Page,
  type Route,
  signedInSession,
  test,
} from "./fixtures"
import type { Goal, GoalListResponse } from "../../contracts/goals"

type TrendPoint = {
  alcohol: number | null
  bmi: number | null
  bodyFatPercentage: number | null
  date: string
  disposition: number | null
  energy: number | null
  jointPain: Record<string, number>
  musclePercentage: number | null
  restingMetabolismKcal: number | null
  sleepHours: number | null
  waistCm: number | null
  weightKg: number | null
}

function point(date: string, overrides: Partial<TrendPoint> = {}): TrendPoint {
  return {
    alcohol: null,
    bmi: null,
    bodyFatPercentage: null,
    date,
    disposition: null,
    energy: null,
    jointPain: {},
    musclePercentage: null,
    restingMetabolismKcal: null,
    sleepHours: null,
    waistCm: null,
    weightKg: null,
    ...overrides,
  }
}

// Today is Friday 2026-11-13 (fixed clock).
const points = [
  point("2026-08-03", { weightKg: 77 }),
  point("2026-10-27", { weightKg: 75 }),
  point("2026-10-28", { restingMetabolismKcal: 1650 }),
  point("2026-10-29", { weightKg: 74.6 }),
  point("2026-11-03", { weightKg: 74 }),
  point("2026-11-04", { restingMetabolismKcal: 1652 }),
  point("2026-11-05", { weightKg: 73.8 }),
  point("2026-11-09", { weightKg: 73 }),
  point("2026-11-10", { bodyFatPercentage: 18, waistCm: 84 }),
  point("2026-11-11", {
    bodyFatPercentage: 18.2,
    restingMetabolismKcal: 1700,
    waistCm: 83.5,
    weightKg: 72.4,
  }),
  point("2026-11-12", { bodyFatPercentage: 18.4 }),
  point("2026-11-13", { weightKg: 72.2 }),
]

// Weight, fat and muscle overlap on every day, so the kg series has points.
const bodyPoints = [
  point("2026-11-03", {
    bodyFatPercentage: 20,
    musclePercentage: 40,
    weightKg: 80,
  }),
  point("2026-11-05", {
    bodyFatPercentage: 20,
    musclePercentage: 40,
    weightKg: 80,
  }),
  point("2026-11-10", {
    bodyFatPercentage: 19,
    musclePercentage: 42,
    weightKg: 78,
  }),
  point("2026-11-12", {
    bodyFatPercentage: 19,
    musclePercentage: 42,
    weightKg: 78,
  }),
]

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })
}

/** Mocks the API for Tendências; `statuses` can fail the first requests. */
async function mockTrends(
  page: Page,
  statuses: number[] = [],
  source: { points: TrendPoint[] } = { points },
) {
  const failures = [...statuses]
  let requests = 0

  await page.clock.setFixedTime(new Date(2026, 10, 13, 12))
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInSession),
  )
  await page.route("**/api/trends", (route) => {
    const status = failures.shift() ?? 200

    requests += 1

    return status === 200
      ? json(route, source)
      : json(route, { message: "Falha ao carregar." }, status)
  })

  return () => requests
}

const summary = (page: Page) => page.getByLabel("Resumo do período")
const picker = (page: Page) => page.getByRole("button", { name: /^Métrica:/ })
const sheet = (page: Page) => page.getByRole("dialog", { name: "Métrica" })
const sheetRow = (page: Page, name: string) =>
  sheet(page).getByRole("radio", { name: new RegExp(`^${name}`) })
async function openPicker(page: Page) {
  await picker(page).click()
  await expect(sheet(page)).toBeVisible()
}
async function pickMetric(page: Page, name: string) {
  await openPicker(page)
  await sheetRow(page, name).click()
  await expect(sheet(page)).toHaveCount(0)
}
const unitChip = (page: Page, name: string) =>
  page
    .getByRole("radiogroup", { name: "Unidade" })
    .getByRole("radio", { name, exact: true })
const period = (page: Page, name: string) =>
  page.getByRole("radio", { name, exact: true })

test("shows the weight average and first-vs-last-week chip for 30 days", async ({
  page,
}) => {
  await mockTrends(page)
  await page.goto("/tendencias")

  await expect(page.getByRole("heading", { name: "Tendências" })).toBeVisible()
  await expect(picker(page)).toHaveAccessibleName("Métrica: Peso")
  await expect(period(page, "30d")).toHaveAttribute("aria-checked", "true")
  await expect(summary(page)).toContainText("73,6kg")
  await expect(summary(page)).toContainText("Caiu 2,3 kg")
  await expect(page.getByTestId("trend-chart")).toHaveAttribute(
    "aria-label",
    "Gráfico de Peso, média 73,6 kg",
  )
  await expect(page.getByTestId("trend-readout")).toHaveText(
    "Toque no gráfico para ver os valores.",
  )
  await expect(page.getByText("Dia", { exact: true })).toBeVisible()
  await expect(page.getByText("Média semanal", { exact: true })).toBeVisible()
  await expect(page.getByText(/só tem registros desde/)).toHaveCount(0)
})

test("switching the period changes the data without another request", async ({
  page,
}) => {
  const requests = await mockTrends(page)

  await page.goto("/tendencias")
  await expect(summary(page)).toContainText("73,6kg")

  await period(page, "14d").click()
  await expect(summary(page)).toContainText("73,1kg")
  await expect(summary(page)).toContainText("Caiu 1,4 kg")

  await period(page, "1 ano").click()
  await expect(summary(page)).toContainText("74,0kg")
  await expect(
    page.getByText(/Peso só tem registros desde 03\/08/),
  ).toBeVisible()

  await period(page, "Tudo").click()
  await expect(summary(page)).toContainText("74,0kg")
  await expect(page.getByText(/só tem registros desde/)).toHaveCount(0)
  expect(requests()).toBe(1)
})

test("the metric sheet opens on the checked metric, arrows wrap without choosing, Space chooses and closes", async ({
  page,
}) => {
  await mockTrends(page)
  await page.goto("/tendencias")

  const radio = (name: RegExp) => sheet(page).getByRole("radio", { name })

  await pickMetric(page, "Gordura")
  await picker(page).click()
  await expect(sheet(page)).toBeVisible()
  await expect(radio(/^Gordura/)).toBeFocused()

  await page.keyboard.press("ArrowDown")
  await expect(radio(/^Músculo/)).toBeFocused()
  await expect(sheet(page)).toBeVisible()
  await expect(radio(/^Gordura/)).toBeChecked()

  await radio(/^Peso/).focus()
  await page.keyboard.press("ArrowUp")
  await expect(radio(/^Disposição/)).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(radio(/^Peso/)).toBeFocused()

  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowDown")
  await expect(radio(/^Músculo/)).toBeFocused()
  await page.keyboard.press("Space")
  await expect(sheet(page)).toHaveCount(0)
  await expect(picker(page)).toHaveAccessibleName("Métrica: Músculo")
})

test("switching the metric updates the average and chip", async ({ page }) => {
  await mockTrends(page)
  await page.goto("/tendencias")

  await pickMetric(page, "Cintura")
  await expect(picker(page)).toHaveAccessibleName("Métrica: Cintura")
  await expect(page.getByText(/tem registros desde 10\/11/)).toBeVisible()

  await pickMetric(page, "Gordura")
  await expect(summary(page)).toContainText("18,2%")
  await expect(summary(page)).toContainText("Sem comparação")
})

test("tapping the scrim closes the sheet without changing the metric", async ({
  page,
}) => {
  await mockTrends(page)
  await page.goto("/tendencias")
  await openPicker(page)
  await page.mouse.click(195, 20)

  await expect(sheet(page)).toHaveCount(0)
  await expect(picker(page)).toHaveAccessibleName("Métrica: Peso")
})

test("lists the six metrics with their last recorded value", async ({
  page,
}) => {
  await mockTrends(page, [], { points: bodyPoints })
  await page.goto("/tendencias")
  await openPicker(page)

  const rows = sheet(page).getByRole("radiogroup", { name: "Métrica" })

  await expect(rows.getByRole("radio")).toHaveText([
    "Peso78,0 kg",
    "Gordura19,0 %",
    "Músculo42,0 %",
    "Cintura—",
    "Sono—",
    "Disposição—",
  ])
  await expect(sheetRow(page, "Peso")).toHaveAttribute("aria-checked", "true")
  await expect(sheet(page).getByText("Último registro")).toBeVisible()

  await page.keyboard.press("Escape")
  await pickMetric(page, "Gordura")
  await unitChip(page, "kg").click()
  await openPicker(page)
  await expect(rows.getByRole("radio").nth(1)).toHaveText("Gordura14,8 kg")
  await expect(rows.getByRole("radio").nth(2)).toHaveText("Músculo32,8 kg")
})

test("Escape closes the sheet without changing the metric", async ({
  page,
}) => {
  await mockTrends(page)
  await page.goto("/tendencias")
  await openPicker(page)
  await page.keyboard.press("Escape")

  await expect(sheet(page)).toHaveCount(0)
  await expect(picker(page)).toHaveAccessibleName("Métrica: Peso")
})

test("shows fat in % or kg and keeps the unit across fat and muscle", async ({
  page,
}) => {
  await mockTrends(page, [], { points: bodyPoints })
  await page.goto("/tendencias")

  await pickMetric(page, "Gordura")
  await expect(unitChip(page, "%")).toHaveAttribute("aria-checked", "true")
  await expect(summary(page)).toContainText("19,5%")
  await expect(summary(page)).toContainText("Caiu 1,0 p.p.")

  await unitChip(page, "kg").click()
  await expect(unitChip(page, "kg")).toHaveAttribute("aria-checked", "true")
  await expect(summary(page)).toContainText("15,4kg")
  await expect(summary(page)).toContainText("Caiu 1,2 kg")
  await expect(page.getByTestId("trend-chart")).toHaveAttribute(
    "aria-label",
    "Gráfico de Gordura, média 15,4 kg",
  )

  await pickMetric(page, "Músculo")
  await expect(unitChip(page, "kg")).toHaveAttribute("aria-checked", "true")
  await expect(summary(page)).toContainText("32,4kg")
  await expect(summary(page)).toContainText("Subiu 0,8 kg")

  await unitChip(page, "%").click()
  await expect(summary(page)).toContainText("41,0%")
})

test("hides the unit control unless fat or muscle is selected", async ({
  page,
}) => {
  await mockTrends(page, [], { points: bodyPoints })
  await page.goto("/tendencias")

  const unit = page.getByRole("radiogroup", { name: "Unidade" })

  await expect(unit).toHaveCount(0)

  for (const name of ["Gordura", "Músculo"]) {
    await pickMetric(page, name)
    await expect(unit).toBeVisible()
  }

  for (const name of ["Peso", "Cintura", "Sono", "Disposição"]) {
    await pickMetric(page, name)
    await expect(unit).toHaveCount(0)
  }
})

test("fits the picker and all six rows at 320px without horizontal scroll", async ({
  page,
}) => {
  await page.setViewportSize({ height: 700, width: 320 })
  await mockTrends(page)
  await page.goto("/tendencias")
  await expect(picker(page)).toBeVisible()
  await openPicker(page)

  for (const name of [
    "Peso",
    "Gordura",
    "Músculo",
    "Cintura",
    "Sono",
    "Disposição",
  ]) {
    await expect(sheetRow(page, name)).toBeInViewport()
  }

  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true)
})

test("notes a history shorter than the period", async ({ page }) => {
  await mockTrends(page)
  await page.goto("/tendencias")

  await pickMetric(page, "Gordura")
  await expect(
    page.getByText(
      "Gordura só tem registros desde 10/11; períodos maiores mostram o mesmo trecho.",
    ),
  ).toBeVisible()
})

test("explains when a period has too few points", async ({ page }) => {
  await mockTrends(page)
  await page.goto("/tendencias")

  await pickMetric(page, "Cintura")
  await expect(
    page.getByText("Ainda não há dados suficientes para este período."),
  ).toBeVisible()
  await expect(
    page.getByText("Cintura tem registros desde 10/11."),
  ).toBeVisible()
  await expect(page.getByTestId("trend-chart")).toHaveCount(0)

  await pickMetric(page, "Sono")
  await expect(
    page.getByText("Ainda não há dados suficientes para este período."),
  ).toBeVisible()
  await expect(page.getByText(/tem registros desde/)).toHaveCount(0)
})

test("the marker snaps to the nearest day and shows its value and week average", async ({
  page,
}) => {
  await mockTrends(page)
  await page.goto("/tendencias")

  const chart = page.getByTestId("trend-chart")
  const box = await chart.boundingBox()

  await expect(page.getByTestId("trend-marker")).toHaveCount(0)
  await chart.click({ position: { x: (box?.width ?? 300) - 12, y: 100 } })

  await expect(page.getByTestId("trend-readout")).toHaveText(
    "sex 13/11 · 72,2 kg · média da semana 72,5",
  )
  await expect(page.getByTestId("trend-marker")).toHaveCount(1)
})

test("lists the weekly averages in an accessible table, newest week first", async ({
  page,
}) => {
  await mockTrends(page)
  await page.goto("/tendencias")

  const details = page.locator('[data-slot="weekly-table"]')
  const toggle = details.getByRole("button", {
    name: "Ver médias semanais como tabela",
  })

  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await expect(details.getByRole("table")).toHaveCount(0)
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-expanded", "true")

  await expect(
    page.getByRole("columnheader", { name: /Semana|Média|Dias/ }),
  ).toHaveText(["Semana", "Média", "Dias"])
  await expect(details.locator("tbody tr")).toHaveText([
    "9–15 nov72,5 kg3",
    "2–8 nov73,9 kg2",
    "26 out – 1 nov74,8 kg2",
  ])
})

test("keeps a retry button when loading fails", async ({ page }) => {
  await mockTrends(page, [500])
  await page.goto("/tendencias")

  await expect(page.getByRole("alert")).toBeVisible()
  await page.getByRole("button", { name: "Tentar de novo" }).click()
  await expect(summary(page)).toContainText("73,6kg")
})

/** Holds /api/trends until `release()`; registered after the mock so `fallback()` reaches it. */
async function gateTrends(page: Page) {
  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  await page.route("**/api/trends", async (route) => {
    await gate
    await route.fallback()
  })

  return release
}

const trendRegion = (page: Page) =>
  page.getByRole("region", { name: "Tendência" })

test("shows a skeleton instead of dashes while loading, without shifting", async ({
  page,
}) => {
  await mockTrends(page)

  const release = await gateTrends(page)

  await page.goto("/tendencias")

  const region = trendRegion(page)
  const skeletons = region.locator('[data-slot="skeleton"]')

  await expect(region).toHaveAttribute("aria-busy", "true")
  await expect(skeletons).toHaveCount(2)
  await expect(skeletons.first()).toBeVisible()
  await expect(skeletons.first()).toHaveAttribute("aria-hidden", "true")
  await expect(skeletons.nth(1)).toHaveAttribute("aria-hidden", "true")
  await expect(region).not.toContainText("—")

  const loadingHeight = (await region.boundingBox())?.height ?? 0

  release()
  await expect(summary(page)).toContainText("73,6kg")
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0)
  await expect(page.locator("[aria-busy='true']")).toHaveCount(0)

  const chart = await page
    .getByRole("region", { name: "Gráfico" })
    .boundingBox()
  const sum = await summary(page).boundingBox()
  const loadedHeight = (chart?.y ?? 0) + (chart?.height ?? 0) - (sum?.y ?? 0)

  expect(Math.abs(loadedHeight - loadingHeight)).toBeLessThan(3)
})

test("the loading skeleton is static with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await mockTrends(page)

  const release = await gateTrends(page)

  await page.goto("/tendencias")

  const block = trendRegion(page).locator('[data-slot="skeleton"]').first()

  await expect(block).toBeVisible()
  await expect(block).toHaveCSS("animation-name", "none")
  release()
})

test("the selection follows refetched data and clears when its day disappears", async ({
  page,
}) => {
  const source = { points }

  await mockTrends(page, [], source)
  await page.goto("/tendencias")

  const chart = page.getByTestId("trend-chart")
  const readout = page.getByTestId("trend-readout")
  const box = await chart.boundingBox()

  await chart.click({ position: { x: (box?.width ?? 300) - 12, y: 100 } })
  await expect(readout).toHaveText("sex 13/11 · 72,2 kg · média da semana 72,5")

  source.points = points.map((item) =>
    item.date === "2026-11-13" ? { ...item, weightKg: 71.8 } : item,
  )
  await page.evaluate(() => window.dispatchEvent(new Event("focus")))
  await expect(readout).toContainText("71,8 kg")
  await expect(page.getByTestId("trend-marker")).toHaveCount(1)

  source.points = points.filter((item) => item.date !== "2026-11-13")
  // The fixed clock never advances, so move it past the resume cooldown.
  await page.clock.setFixedTime(new Date(2026, 10, 13, 12, 0, 2))
  await page.evaluate(() => window.dispatchEvent(new Event("focus")))
  await expect(readout).toHaveText("Toque no gráfico para ver os valores.")
  await expect(page.getByTestId("trend-marker")).toHaveCount(0)
})

test("the picker adds the body-state scales once enabled, and charts a 0-based one", async ({
  page,
}) => {
  await mockTrends(page, [], {
    points: [
      point("2026-11-03", { alcohol: 0, weightKg: 80 }),
      point("2026-11-05", { alcohol: 1, weightKg: 80 }),
      point("2026-11-10", { alcohol: 3, weightKg: 78 }),
    ],
  })
  await showMeasurementFields(page, ["energy", "alcohol"])
  await page.goto("/tendencias")
  await openPicker(page)

  await expect(
    sheet(page).getByRole("radiogroup", { name: "Métrica" }).getByRole("radio"),
  ).toHaveText([
    "Peso78,0 kg",
    "Gordura—",
    "Músculo—",
    "Cintura—",
    "Sono—",
    "Disposição—",
    "Energia—",
    "Álcool3,0 /3",
  ])

  await sheetRow(page, "Álcool").click()
  await expect(
    page.getByRole("img", { name: /^Gráfico de Álcool, média/ }),
  ).toBeVisible()
})

test("the picker lists only weight and the metrics the account shows", async ({
  page,
}) => {
  await mockTrends(page, [], { points: bodyPoints })
  await hideMeasurementFields(page, ["bodyFatPercentage", "waistCm"])
  await page.goto("/tendencias")
  await openPicker(page)

  await expect(
    sheet(page).getByRole("radiogroup", { name: "Métrica" }).getByRole("radio"),
  ).toHaveText(["Peso78,0 kg", "Músculo42,0 %", "Sono—", "Disposição—"])
})

test("joint pain is one metric whose joint is picked in a second select", async ({
  page,
}) => {
  await mockTrends(page, [], {
    points: [
      point("2026-11-03", { jointPain: { kneeRight: 2 }, weightKg: 80 }),
      point("2026-11-05", {
        jointPain: { kneeRight: 4, neck: 1 },
        weightKg: 80,
      }),
      point("2026-11-10", { jointPain: { kneeRight: 3 }, weightKg: 78 }),
    ],
  })
  await showMeasurementFields(page, ["jointPain"])
  await page.goto("/tendencias")
  await openPicker(page)

  const radios = sheet(page)
    .getByRole("radiogroup", { name: "Métrica" })
    .getByRole("radio")

  await expect(radios.filter({ hasText: /^Dor/ })).toHaveText([
    "Dor articular2 de 14",
  ])

  await sheetRow(page, "Dor articular").click()

  const joint = page.getByRole("combobox", { name: "Articulação" })

  await expect(joint).toHaveText("Pescoço")
  await joint.click()
  await page.getByRole("option", { name: "Joelho direito" }).click()
  await expect(
    page.getByRole("img", { name: /^Gráfico de Dor · Joelho direito, média/ }),
  ).toBeVisible()
})

test("the picker has no joint metrics while joint pain is hidden", async ({
  page,
}) => {
  await mockTrends(page, [], {
    points: [point("2026-11-03", { jointPain: { kneeRight: 2 } })],
  })
  await page.goto("/tendencias")
  await openPicker(page)

  await expect(sheet(page).getByRole("radio", { name: /^Dor/ })).toHaveCount(0)
})

function goal(overrides: Partial<Goal>): Goal {
  return {
    deadline: null,
    endDate: null,
    id: "g1",
    startBodyFatPercentage: null,
    startDate: "2026-10-01",
    startMusclePercentage: null,
    startWaistCm: null,
    startWeightKg: 76,
    targetBodyFatPercentage: null,
    targetMusclePercentage: null,
    targetWaistCm: null,
    targetWeightKg: 74,
    toleranceKg: null,
    type: "lose",
    weeklyRateKg: null,
    ...overrides,
  }
}

/** Each segment's points as [x, y] pairs, in drawing order. */
async function goalLineCoordinates(page: Page) {
  const attributes = await page
    .getByTestId("goal-line")
    .evaluateAll((lines) => lines.map((line) => line.getAttribute("points")))

  return attributes.map((points) =>
    (points ?? "").split(" ").map((pair) => pair.split(",").map(Number)),
  )
}

test("draws a dashed goal line per goal version, flat without a pace and sloped to a deadline, then flat", async ({
  page,
}) => {
  await mockTrends(page)
  await page.route("**/api/goals", (route) =>
    json(route, {
      items: [
        goal({ endDate: "2026-11-01", id: "no-pace" }),
        goal({
          deadline: "2026-11-10",
          id: "deadline",
          startDate: "2026-11-02",
          startWeightKg: 74,
          targetWeightKg: 71,
        }),
      ],
    } satisfies GoalListResponse),
  )
  await page.goto("/tendencias")

  await expect(page.getByTestId("goal-line")).toHaveCount(2)
  await expect(page.getByText("Meta", { exact: true })).toBeVisible()

  const [flat, sloped] = await goalLineCoordinates(page)

  expect(flat).toHaveLength(2)
  expect(flat[0][1]).toBe(flat[1][1])
  expect(flat[1][0]).toBeLessThan(sloped[0][0])
  // Lower weight is further down the chart
  expect(sloped).toHaveLength(3)
  expect(sloped[1][1]).toBeGreaterThan(sloped[0][1])
  expect(sloped[2][1]).toBe(sloped[1][1])

  await pickMetric(page, "Gordura")
  await expect(page.getByTestId("goal-line")).toHaveCount(0)
  await expect(page.getByText("Meta", { exact: true })).toHaveCount(0)
})
