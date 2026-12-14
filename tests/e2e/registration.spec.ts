import type {
  OptionalMeasurementField,
  SessionUser,
} from "../../contracts/auth"
import type { JointPain } from "../../contracts/measurements"
import {
  expect,
  type Page,
  type Route,
  signedInSession,
  test,
} from "./fixtures"

type StoredMeasurement = {
  id: string
  date: string
  weightKg: number
  bodyFatPercentage: number | null
  musclePercentage: number | null
  restingMetabolismKcal: number | null
  waistCm: number | null
  sleepHours: number | null
  disposition: number | null
  energy: number | null
  alcohol: number | null
  offProtocol: true | null
  sick: true | null
  jointPain: JointPain
  notes: string | null
  createdAt: string
  updatedAt: string
}

type ApiState = {
  deletedIds: string[]
  listQueries: string[]
  puts: Array<{ body: unknown; date: string }>
}

const EXISTING_DATE = "2026-06-10"
const PREVIOUS_DATE = "2026-06-09"

function createMeasurement(
  overrides: Partial<StoredMeasurement> & { date: string },
): StoredMeasurement {
  return {
    bodyFatPercentage: null,
    createdAt: "2026-06-09T12:00:00.000Z",
    disposition: null,
    energy: null,
    alcohol: null,
    offProtocol: null,
    sick: null,
    jointPain: {},
    id: `measurement-${overrides.date}`,
    musclePercentage: null,
    notes: null,
    restingMetabolismKcal: null,
    sleepHours: null,
    updatedAt: "2026-06-09T12:00:00.000Z",
    waistCm: null,
    weightKg: 72.9,
    ...overrides,
  }
}

const existingMeasurement = createMeasurement({
  bodyFatPercentage: 20,
  date: EXISTING_DATE,
  disposition: 4,
  musclePercentage: 40,
  notes: "Em jejum",
  restingMetabolismKcal: 1700,
  sleepHours: 7.5,
  waistCm: 80.5,
  weightKg: 72,
})

const previousMeasurement = createMeasurement({
  bodyFatPercentage: 20.4,
  date: PREVIOUS_DATE,
  disposition: 3,
  sleepHours: 6.5,
  waistCm: 81,
  weightKg: 72.6,
})

async function mockApi(
  page: Page,
  options: {
    failPut?: boolean
    heightCm?: number | null
    listDelayAfterSaveMs?: number
    lookupDelayMs?: number
    measurementFields?: OptionalMeasurementField[]
    putDelayMs?: number
    records?: StoredMeasurement[]
    units?: Pick<SessionUser, "lengthUnit" | "weightUnit">
  } = {},
): Promise<ApiState> {
  const state: ApiState = { deletedIds: [], listQueries: [], puts: [] }
  const records = options.records ?? []
  const sessionUser = {
    ...signedInSession.user,
    measurementFields:
      options.measurementFields ?? signedInSession.user.measurementFields,
    ...options.units,
  }

  await page.route("**/api/auth/session", (route) =>
    json(route, { user: sessionUser }),
  )
  await page.route("**/api/me", (route) => {
    Object.assign(sessionUser, route.request().postDataJSON())

    return json(route, { user: sessionUser })
  })
  await page.route("**/api/goal", (route) =>
    json(route, { goal: null, startReference: {} }),
  )
  await page.route("**/api/dashboard/weekly", (route) => {
    const emptyWeek = {
      averages: {
        bmi: null,
        bodyFatKg: null,
        bodyFatPercentage: null,
        muscleKg: null,
        musclePercentage: null,
        restingMetabolismKcal: null,
        jointPain: {},
        weightKg: null,
      },
      isCurrentWeek: true,
      isPartialWeek: true,
      measurementCount: 0,
      weekEndDate: "2026-06-14",
      weekStartDate: "2026-06-08",
    }

    return json(route, {
      current: emptyWeek,
      previous: { ...emptyWeek, isCurrentWeek: false, isPartialWeek: false },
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
    const url = new URL(route.request().url())

    state.listQueries.push(url.search)

    if (options.listDelayAfterSaveMs && state.puts.length > 0) {
      await new Promise((resolve) =>
        setTimeout(resolve, options.listDelayAfterSaveMs),
      )
    }

    const from = url.searchParams.get("from")
    const to = url.searchParams.get("to")
    const limit = Number(url.searchParams.get("limit") ?? "30")
    const items = records
      .filter((record) => !from || record.date >= from)
      .filter((record) => !to || record.date <= to)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, limit)
      .map((record) => ({
        ...record,
        derived: { bmi: 25, bodyFatKg: null, muscleKg: null },
      }))

    return json(route, { items })
  })
  await page.route("**/api/measurements/by-date/*", async (route) => {
    const request = route.request()
    const date = new URL(request.url()).pathname.split("/").pop() ?? ""

    if (request.method() === "GET") {
      if (options.lookupDelayMs) {
        await new Promise((resolve) =>
          setTimeout(resolve, options.lookupDelayMs),
        )
      }

      const record = records.find((item) => item.date === date)

      if (!record) {
        return json(route, { message: "Medida não encontrada." }, 404)
      }

      return json(route, {
        heightCm: options.heightCm === undefined ? 180 : options.heightCm,
        item: record,
      })
    }

    state.puts.push({ body: request.postDataJSON(), date })

    if (options.putDelayMs) {
      await new Promise((resolve) => setTimeout(resolve, options.putDelayMs))
    }

    if (options.failPut) {
      return json(route, { message: "Falha ao salvar." }, 500)
    }

    const saved = createMeasurement({ date, ...request.postDataJSON() })

    const index = records.findIndex((item) => item.date === date)

    if (index === -1) {
      records.push(saved)
    } else {
      records[index] = saved
    }

    return json(route, { item: saved })
  })
  await page.route("**/api/measurements/*", (route) => {
    const request = route.request()

    if (request.method() === "DELETE") {
      const id = request.url().split("/").pop() ?? ""

      state.deletedIds.push(id)
      const index = records.findIndex((item) => item.id === id)

      if (index >= 0) {
        records.splice(index, 1)
      }

      return json(route, { ok: true })
    }

    return route.fallback()
  })

  return state
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })
}

function getToday(): string {
  const today = new Date()

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-")
}

function formatDayMonth(isoDate: string): string {
  const [, month, day] = isoDate.split("-")

  return `${day}/${month}`
}

const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true })

/**
 * Empties a masked field one Backspace per digit. Select-all is avoided because
 * the field's deferred focus handler can collapse the selection before the delete.
 */
async function clearField(page: Page, label: string) {
  const input = field(page, label)
  const digitCount = (await input.inputValue()).replace(/\D/g, "").length

  for (let i = 0; i < digitCount; i++) {
    await input.press("Backspace")
  }

  await expect(input).toHaveValue("")
}

async function paste(page: Page, label: string, text: string) {
  await field(page, label).evaluate((input, value) => {
    const data = new DataTransfer()

    data.setData("text", value)
    input.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    )
  }, text)
}

test("creates a measurement for today and returns to Home", async ({
  page,
}) => {
  const state = await mockApi(page, { records: [previousMeasurement] })

  await page.goto("/")
  await page.getByRole("link", { name: "Registrar medida" }).click()

  await expect(page).toHaveURL(`/entry?date=${getToday()}`)
  await expect(page.getByText("Nova medida", { exact: true })).toBeVisible()
  await expect(page.getByText("Calculados")).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: "Excluir medida" }),
  ).toHaveCount(0)
  await expect(
    page.getByRole("link", { name: "Registrar medida" }),
  ).toHaveCount(0)
  await expect(field(page, "Peso")).toHaveValue("")
  await expect(field(page, "Sono")).toHaveValue("")

  await field(page, "Peso").pressSequentially("724")
  await expect(field(page, "Peso")).toHaveValue("72,4")
  await field(page, "Gordura").pressSequentially("148")
  await field(page, "Metabolismo").pressSequentially("1700")
  await field(page, "Cintura").pressSequentially("805")
  await page.getByRole("radio", { name: "5" }).click()
  await page.getByLabel("Notas").fill("  Sem café  ")
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page).toHaveURL("/")
  await expect(
    page.locator('[data-slot="toast-region"]').getByRole("status"),
  ).toHaveText(`Medida de ${formatDayMonth(getToday())} salva`)
  expect(state.puts).toEqual([
    {
      body: {
        alcohol: null,
        bodyFatPercentage: 14.8,
        disposition: 5,
        energy: null,
        musclePercentage: null,
        offProtocol: null,
        notes: "Sem café",
        restingMetabolismKcal: 1700,
        sick: null,
        jointPain: {},
        sleepHours: null,
        waistCm: 80.5,
        weightKg: 72.4,
      },
      date: getToday(),
    },
  ])
})

test("Home shows the updated 7-day average right after saving, without a stale frame", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  // The post-save list is slow, so Home showing the pre-save cache would be visible.
  await mockApi(page, {
    listDelayAfterSaveMs: 600,
    lookupDelayMs: 400,
    records: [previousMeasurement],
  })

  await page.goto("/")
  await expect(
    page.getByRole("region", { name: "Últimos 7 dias" }),
  ).toContainText("72,6")
  await page.getByRole("link", { name: "Registrar medida" }).click()
  // The delayed lookup resets the form when it lands, so type only after it.
  await expect(page.getByText("Nova medida", { exact: true })).toBeVisible()
  await field(page, "Peso").pressSequentially("724")
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page).toHaveURL("/")
  // A one-shot read: web-first assertions would retry until the refetch lands and hide the stale frame.
  const overview = await page
    .getByLabel("Últimos 7 dias", { exact: true })
    .innerText()

  // The 7-day average now includes the new record (72,6 and 72,4).
  expect(overview).not.toContain("72,6")
  expect(overview).toContain("72,5")
})

test("saving shows a spinner and keeps the footer button width", async ({
  page,
}) => {
  await mockApi(page, { putDelayMs: 800 })
  await page.goto("/entry?date=2026-06-10")
  await field(page, "Peso").pressSequentially("724")

  const save = page.getByRole("button", { name: "Salvar" })
  const labelWidth = (
    await save.locator('[data-slot="busy-label"]').boundingBox()
  )?.width

  await save.click()

  const saving = page.getByRole("button", { name: "Salvando" })
  const spinner = saving.locator('[data-slot="spinner"]')

  await expect(spinner).toBeVisible()
  await expect(spinner).toHaveAttribute("aria-hidden", "true")
  expect(
    (await saving.locator('[data-slot="busy-label"]').boundingBox())?.width,
  ).toBe(labelWidth)
})

test("the footer button reads Salvar when creating", async ({ page }) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  await expect(page.getByRole("button", { name: "Salvar" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Atualizar" })).toHaveCount(0)
})

test("masks typing, deleting and pasting in numeric fields", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  const weight = field(page, "Peso")

  await weight.pressSequentially("00724")
  await expect(weight).toHaveValue("72,4")
  await weight.press("Backspace")
  await expect(weight).toHaveValue("7,2")
  // Leaving the field first, so filling it again doesn't advance focus.
  await page.getByLabel("Notas").focus()
  await weight.pressSequentially("99999")
  await expect(weight).toHaveValue("729,9")

  await weight.press("Control+a")
  await weight.press("Backspace")
  await expect(weight).toHaveValue("")

  await paste(page, "Peso", "72.4")
  await expect(weight).toHaveValue("72,4")
  await paste(page, "Peso", "73,1")
  await expect(weight).toHaveValue("73,1")

  const metabolism = field(page, "Metabolismo")

  await metabolism.pressSequentially("1700")
  await expect(metabolism).toHaveValue("1700")
  await metabolism.pressSequentially("5")
  await expect(metabolism).toHaveValue("1700")

  const sleep = field(page, "Sono")

  await sleep.pressSequentially("2405")
  await expect(sleep).toHaveValue("24,0")
})

test("an account in lb and in enters a measurement in them and reads it back unchanged", async ({
  page,
}) => {
  const state = await mockApi(page, {
    records: [],
    units: { lengthUnit: "in", weightUnit: "lb" },
  })

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await field(page, "Peso").pressSequentially("1805")
  await expect(field(page, "Peso")).toHaveValue("180,5")
  await expect(page.getByText("lb", { exact: true })).toBeVisible()
  await field(page, "Cintura").pressSequentially("325")
  await expect(page.getByText("in", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page).toHaveURL("/")
  expect(state.puts).toMatchObject([
    { body: { waistCm: 82.55, weightKg: 81.87 }, date: EXISTING_DATE },
  ])

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await expect(field(page, "Peso")).toHaveValue("180,5")
  await expect(field(page, "Cintura")).toHaveValue("32,5")
})

test("an out-of-range weight in lb names the limits in lb", async ({
  page,
}) => {
  await mockApi(page, { units: { lengthUnit: "cm", weightUnit: "lb" } })
  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await field(page, "Peso").pressSequentially("400")
  await field(page, "Peso").blur()

  await expect(
    page.getByText("Use um valor entre 44.1 e 661.3 lb."),
  ).toBeVisible()
})

test("loads a past date for editing with calculated values and previous hints", async ({
  page,
}) => {
  const state = await mockApi(page, {
    records: [existingMeasurement, previousMeasurement],
  })

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await expect(page.getByText("Editando", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Atualizar" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Salvar" })).toHaveCount(0)
  await expect(field(page, "Peso")).toHaveValue("72,0")
  await expect(field(page, "Gordura")).toHaveValue("20,0")
  await expect(field(page, "Músculo")).toHaveValue("40,0")
  await expect(field(page, "Metabolismo")).toHaveValue("1700")
  await expect(field(page, "Cintura")).toHaveValue("80,5")
  await expect(field(page, "Sono")).toHaveValue("7,5")
  await expect(page.getByRole("radio", { name: "4" })).toHaveAttribute(
    "aria-checked",
    "true",
  )
  await expect(page.getByLabel("Notas")).toHaveValue("Em jejum")

  const calculated = page.getByRole("group", {
    name: "Valores calculados, somente leitura",
  })

  await expect(calculated).toContainText("22,2")
  await expect(calculated).toContainText("14,4kg")
  await expect(calculated).toContainText("28,8kg")

  await expect(page.getByText("anterior: 72,6")).toBeVisible()
  await expect(page.getByText("anterior: 81,0")).toBeVisible()
  await expect(page.getByText("anterior: 3")).toBeVisible()
  expect(
    state.listQueries.some((query) => query.includes("to=2026-06-09")),
  ).toBe(true)

  // Calculated values follow the typed weight and blank out when it is invalid.
  await clearField(page, "Peso")
  await field(page, "Peso").pressSequentially("75")
  await expect(field(page, "Peso")).toHaveValue("7,5")
  await expect(calculated).not.toContainText("22,2")
  await expect(calculated).toContainText("—")
})

test("editing without a height shows BMI as a dash and the other calculated values", async ({
  page,
}) => {
  await mockApi(page, {
    heightCm: null,
    records: [existingMeasurement, previousMeasurement],
  })

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  const calculated = page.getByRole("group", {
    name: "Valores calculados, somente leitura",
  })

  await expect(calculated.getByText("IMC").locator("..")).toContainText("—")
  await expect(calculated).toContainText("14,4kg")
  await expect(calculated).toContainText("28,8kg")
})

test("saving an edit clears emptied fields with null", async ({ page }) => {
  const state = await mockApi(page, { records: [existingMeasurement] })

  await page.goto(`/entry?date=${EXISTING_DATE}`)
  await expect(field(page, "Peso")).toHaveValue("72,0")

  await clearField(page, "Peso")
  await field(page, "Peso").pressSequentially("731")
  await clearField(page, "Cintura")
  await clearField(page, "Sono")
  await page.getByRole("radio", { name: "4" }).click()
  await page.getByLabel("Notas").fill("   ")
  await page.getByRole("button", { name: "Atualizar" }).click()

  await expect(page).toHaveURL("/")
  expect(state.puts).toEqual([
    {
      body: {
        alcohol: null,
        bodyFatPercentage: 20,
        disposition: null,
        energy: null,
        musclePercentage: 40,
        notes: null,
        offProtocol: null,
        restingMetabolismKcal: 1700,
        sick: null,
        jointPain: {},
        sleepHours: null,
        waistCm: null,
        weightKg: 73.1,
      },
      date: EXISTING_DATE,
    },
  ])
})

test("sleep stepper starts from the previous value and steps by half an hour", async ({
  page,
}) => {
  await mockApi(page, { records: [previousMeasurement] })
  await page.goto("/entry?date=2026-06-10")

  const sleep = field(page, "Sono")

  await expect(sleep).toHaveValue("")
  await page.getByRole("button", { name: "Aumentar 0,5 hora" }).click()
  await expect(sleep).toHaveValue("6,5")
  await page.getByRole("button", { name: "Aumentar 0,5 hora" }).click()
  await expect(sleep).toHaveValue("7,0")
  await page.getByRole("button", { name: "Diminuir 0,5 hora" }).click()
  await page.getByRole("button", { name: "Diminuir 0,5 hora" }).click()
  await expect(sleep).toHaveValue("6,0")
})

test("sleep stepper buttons keep focus on the sleep input", async ({
  page,
}) => {
  await mockApi(page, { records: [previousMeasurement] })
  await page.goto("/entry?date=2026-06-10")

  const sleep = field(page, "Sono")

  await sleep.focus()
  await page.getByRole("button", { name: "Aumentar 0,5 hora" }).click()
  await expect(sleep).toHaveValue("6,5")
  await expect(sleep).toBeFocused()
})

test("sleep stepper starts at 7 h without a previous record and disposition clears on a second tap", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  await page.getByRole("button", { name: "Diminuir 0,5 hora" }).click()
  await expect(field(page, "Sono")).toHaveValue("7,0")

  const three = page.getByRole("radio", { name: "3" })

  await three.click()
  await expect(three).toHaveAttribute("aria-checked", "true")
  await three.click()
  await expect(three).toHaveAttribute("aria-checked", "false")
})

test("validation shows reserved-slot errors and focuses the first invalid field", async ({
  page,
}) => {
  const state = await mockApi(page)

  await page.goto("/entry?date=2026-06-10")

  const waist = field(page, "Cintura")
  const form = page.locator("#registration-form")
  const before = await form.boundingBox()

  // Missing weight and an out-of-range waist and body fat.
  await field(page, "Gordura").pressSequentially("900")
  await waist.pressSequentially("2999")
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page.getByText("Informe o peso.")).toBeVisible()
  await expect(page.getByText("Use um valor entre 1 e 80 %.")).toBeVisible()
  await expect(page.getByText("Use um valor entre 30 e 250 cm.")).toBeVisible()
  await expect(field(page, "Peso")).toBeFocused()
  await expect(field(page, "Peso")).toHaveAttribute("aria-invalid", "true")
  await expect(field(page, "Músculo")).not.toHaveAttribute("aria-invalid")

  // The error slots are reserved, so showing errors does not resize the form.
  const after = await form.boundingBox()

  expect(after?.height).toBe(before?.height)

  await field(page, "Peso").pressSequentially("3500")
  await expect(field(page, "Peso")).toHaveValue("350,0")
  await expect(page.getByText("Use um valor entre 20 e 300 kg.")).toBeVisible()
  await field(page, "Peso").press("Backspace")
  await expect(page.getByText("Use um valor entre 20 e 300 kg.")).toHaveCount(0)
  await clearField(page, "Gordura")
  await clearField(page, "Cintura")
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page).toHaveURL("/")
  expect(state.puts).toHaveLength(1)
})

test("shows a field error only after changing the field and leaving it", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  const rangeError = page.getByText("Use um valor entre 20 e 300 kg.")

  await field(page, "Peso").focus()
  await field(page, "Sono").focus()
  await expect(page.getByText("Informe o peso.")).toHaveCount(0)
  await expect(field(page, "Peso")).not.toHaveAttribute("aria-invalid")

  await field(page, "Peso").pressSequentially("199")
  await expect(rangeError).toHaveCount(0)
  await field(page, "Sono").focus()
  await expect(rangeError).toBeVisible()
})

test("a failed save keeps the values and shows a persistent failure toast", async ({
  page,
}) => {
  await mockApi(page, { failPut: true })
  await page.goto("/entry?date=2026-06-10")

  await field(page, "Peso").pressSequentially("725")
  await page.getByRole("button", { name: "Salvar" }).click()

  const toast = page.getByRole("alert")

  await expect(toast).toContainText("Não foi possível salvar a medida.")
  await expect(page).toHaveURL(/\/entry/)
  await expect(field(page, "Peso")).toHaveValue("72,5")
  await expect(page.getByRole("button", { name: "Salvar" })).toBeEnabled()

  const toastBox = await toast.boundingBox()
  const footBox = await page.getByRole("contentinfo").boundingBox()

  expect(toastBox && footBox && toastBox.y + toastBox.height <= footBox.y).toBe(
    true,
  )
  await page.waitForTimeout(3500)
  await expect(toast).toBeVisible()
  await toast.getByRole("button", { name: "Fechar" }).click()
  await expect(toast).toHaveCount(0)
})

test("saving offline fails at once with the error toast instead of staying busy", async ({
  context,
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")
  await field(page, "Peso").pressSequentially("725")
  await context.setOffline(true)
  // Mocked routes answer even offline, so the write fails the way a real offline fetch does.
  await page.route("**/api/measurements/by-date/**", (route) =>
    route.abort("internetdisconnected"),
  )
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page.getByRole("alert")).toBeVisible()
  await expect(page.getByRole("button", { name: "Salvar" })).toBeEnabled()
  await expect(page).toHaveURL(/\/entry/)
})

test("cancel without changes leaves immediately", async ({ page }) => {
  await mockApi(page)
  await page.goto("/history")
  await page.getByRole("link", { name: "Registrar medida" }).click()
  await page.getByRole("button", { name: "Cancelar" }).click()

  await expect(page.getByRole("alertdialog")).toHaveCount(0)
  await expect(page).toHaveURL("/history")
})

test("cancel on a deep link goes to Home", async ({ page }) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")
  await page.getByRole("button", { name: "Cancelar" }).click()

  await expect(page).toHaveURL("/")
})

test("cancel with changes asks before discarding", async ({ page }) => {
  await mockApi(page)
  await page.goto("/history")
  await page.getByRole("link", { name: "Registrar medida" }).click()
  await field(page, "Peso").pressSequentially("725")

  const cancel = page.getByRole("button", { name: "Cancelar" })

  await cancel.click()

  const dialog = page.getByRole("alertdialog", {
    name: "Descartar alterações?",
  })

  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(
    "Os valores digitados nesta medida serão perdidos.",
  )
  await expect(
    dialog.getByRole("button", { name: "Continuar editando" }),
  ).toBeFocused()

  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/entry/)
  await expect(field(page, "Peso")).toHaveValue("72,5")
  await expect(cancel).toBeFocused()

  await cancel.click()
  await dialog.getByRole("button", { name: "Descartar" }).click()
  await expect(page).toHaveURL("/history")
})

test("changing the date with changes asks first, without changes loads the date", async ({
  page,
}) => {
  // June 2026 is the current month, so the sheet shows the dates under test.
  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await mockApi(page, { records: [existingMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)
  await expect(page.getByText("Editando", { exact: true })).toBeVisible()

  // Without changes the previous day loads immediately.
  await page.getByRole("button", { name: "Dia anterior" }).click()
  await expect(page).toHaveURL(`/entry?date=${PREVIOUS_DATE}`)
  await expect(page.getByText("Nova medida", { exact: true })).toBeVisible()
  await expect(field(page, "Peso")).toHaveValue("")

  // With changes the dialog asks, and keeping the edit leaves the date alone.
  await field(page, "Peso").pressSequentially("725")
  await page.getByRole("button", { name: "Próximo dia" }).click()

  const dialog = page.getByRole("alertdialog", {
    name: "Descartar alterações?",
  })

  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "Continuar editando" }).click()
  await expect(page).toHaveURL(`/entry?date=${PREVIOUS_DATE}`)
  await expect(field(page, "Peso")).toHaveValue("72,5")

  await page.getByRole("button", { name: "Próximo dia" }).click()
  await dialog.getByRole("button", { name: "Descartar" }).click()
  await expect(page).toHaveURL(`/entry?date=${EXISTING_DATE}`)
  await expect(page.getByText("Editando", { exact: true })).toBeVisible()
  await expect(field(page, "Peso")).toHaveValue("72,0")

  // The date picker goes through the same check.
  await openDateSheet(page)
  await page.getByRole("button", { name: /, 9 de junho de 2026/ }).click()
  await expect(page).toHaveURL(`/entry?date=${PREVIOUS_DATE}`)
})

/** Makes every by-date lookup from now on take long, so only cached data can render quickly. */
async function slowDownLookups(page: Page) {
  await page.route("**/api/measurements/by-date/*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000))
    await route.fallback()
  })
}

test("moving to the previous day shows its prefetched values without loading", async ({
  page,
}) => {
  await mockApi(page, { records: [existingMeasurement, previousMeasurement] })

  const prefetched = Promise.all([
    page.waitForResponse((response) =>
      response.url().endsWith(`/by-date/${PREVIOUS_DATE}`),
    ),
    page.waitForResponse((response) =>
      response.url().includes("to=2026-06-08"),
    ),
  ])

  await page.goto(`/entry?date=${EXISTING_DATE}`)
  await expect(page.getByText("Editando", { exact: true })).toBeVisible()
  await prefetched
  await slowDownLookups(page)

  await page.getByRole("button", { name: "Dia anterior" }).click()
  await expect(page).toHaveURL(`/entry?date=${PREVIOUS_DATE}`)
  await expect(page.getByText("Editando", { exact: true })).toBeVisible({
    timeout: 500,
  })
  await expect(field(page, "Peso")).toHaveValue("72,6")
  await expect(page.getByText("Carregando")).toHaveCount(0)
})

test("returning to a visited day shows its values immediately", async ({
  page,
}) => {
  await mockApi(page, { records: [existingMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)
  await expect(page.getByText("Editando", { exact: true })).toBeVisible()

  await page.getByRole("button", { name: "Dia anterior" }).click()
  await page.getByRole("button", { name: "Dia anterior" }).click()
  await expect(page).toHaveURL("/entry?date=2026-06-08")
  await expect(page.getByText("Nova medida", { exact: true })).toBeVisible()
  await slowDownLookups(page)

  await page.getByRole("button", { name: "Próximo dia" }).click()
  await page.getByRole("button", { name: "Próximo dia" }).click()
  await expect(page).toHaveURL(`/entry?date=${EXISTING_DATE}`)
  await expect(page.getByText("Editando", { exact: true })).toBeVisible({
    timeout: 500,
  })
  await expect(field(page, "Peso")).toHaveValue("72,0")
  await expect(page.getByText("Carregando")).toHaveCount(0)
})

test("the mode badge sits in the header and follows the loading and edit states", async ({
  page,
}) => {
  await mockApi(page, { lookupDelayMs: 600, records: [existingMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)

  const header = page.locator("header")

  await expect(header.getByText("Carregando")).toBeVisible()
  await expect(header.locator('[data-slot="spinner"]')).toBeVisible()
  await expect(header.locator('[data-slot="spinner"]')).toHaveAttribute(
    "aria-hidden",
    "true",
  )
  const loadingHeight = (await header.boundingBox())?.height

  await expect(header.getByText("Editando", { exact: true })).toBeVisible()
  await expect(header.getByRole("button", { name: "Cancelar" })).toBeVisible()
  const editHeight = (await header.boundingBox())?.height

  await page.getByRole("button", { name: "Dia anterior" }).click()
  await expect(header.getByText("Nova medida", { exact: true })).toBeVisible()
  const createHeight = (await header.boundingBox())?.height

  expect(loadingHeight).toBeGreaterThan(0)
  expect(editHeight).toBe(loadingHeight)
  expect(createHeight).toBe(loadingHeight)
})

test("a failed lookup shows the error without a badge and retries", async ({
  page,
}) => {
  await mockApi(page, { records: [existingMeasurement] })

  const fail = (route: Route) =>
    json(route, { message: "Falha no servidor." }, 500)

  await page.route("**/api/measurements/by-date/*", fail)
  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await expect(page.getByRole("alert")).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Tentar novamente" }),
  ).toBeVisible()
  await expect(page.locator("header").getByRole("status")).toHaveCount(0)

  await page.unroute("**/api/measurements/by-date/*", fail)
  await page.getByRole("button", { name: "Tentar novamente" }).click()

  await expect(
    page.locator("header").getByText("Editando", { exact: true }),
  ).toBeVisible()
  await expect(page.getByRole("alert")).toHaveCount(0)
})

test("the next-day arrow is disabled today and future dates fall back to today", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2999-01-01")

  await expect(page.getByRole("button", { name: "Próximo dia" })).toBeDisabled()
  await expect(
    page.getByRole("button", { name: /^Data da medida/ }),
  ).toBeVisible()
  await expect(page.getByText("Nova medida", { exact: true })).toBeVisible()

  await page.getByRole("button", { name: "Dia anterior" }).click()
  await expect(page.getByRole("button", { name: "Próximo dia" })).toBeEnabled()
})

test("deletes an existing measurement after confirming", async ({ page }) => {
  const state = await mockApi(page, { records: [existingMeasurement] })

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  const open = page.getByRole("button", { name: "Excluir medida" })

  await open.click()

  const dialog = page.getByRole("alertdialog")

  await expect(dialog).toContainText("Excluir medida de 10/06?")
  await expect(dialog.locator("strong")).toHaveText("10/06")
  await expect(dialog).toContainText("Esta medida será removida do histórico.")
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused()

  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(open).toBeFocused()
  expect(state.deletedIds).toEqual([])

  await open.click()
  await dialog.getByRole("button", { name: "Excluir" }).click()

  await expect(page).toHaveURL("/")
  await expect(
    page.locator('[data-slot="toast-region"]').getByRole("status"),
  ).toHaveText("Medida de 10/06 excluída")
  expect(state.deletedIds).toEqual([`measurement-${EXISTING_DATE}`])
})

test("the document scrolls, the header stays pinned and Excluir medida clears the footer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApi(page, { records: [existingMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)
  await expect(page.getByLabel("Peso")).toHaveValue("72,0")

  const canScroll = await page.evaluate(
    () => (document.scrollingElement?.scrollHeight ?? 0) > window.innerHeight,
  )

  expect(canScroll).toBe(true)

  await page.evaluate(() =>
    window.scrollTo(0, document.scrollingElement?.scrollHeight ?? 0),
  )

  const scrollY = await page.evaluate(() => window.scrollY)

  expect(scrollY).toBeGreaterThan(0)

  const header = await page.getByRole("banner").boundingBox()
  const footer = await page.getByRole("contentinfo").boundingBox()
  const remove = await page
    .getByRole("button", { name: "Excluir medida" })
    .boundingBox()

  expect(header?.y).toBe(0)
  expect(footer).not.toBeNull()
  expect(remove).not.toBeNull()
  expect((remove?.y ?? 0) + (remove?.height ?? 0)).toBeLessThanOrEqual(
    footer?.y ?? 0,
  )
})

async function openDateSheet(page: Page) {
  await page.getByRole("button", { name: /^Data da medida/ }).click()
  await expect(
    page.getByRole("dialog", { name: "Escolher data" }),
  ).toBeVisible()
}

test("focus advances through the fields as each one reaches its digit cap", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  await field(page, "Peso").pressSequentially("753")
  await expect(field(page, "Peso")).toBeFocused()

  await field(page, "Peso").pressSequentially("1")
  await expect(field(page, "Gordura")).toBeFocused()
  await page.keyboard.type("253")
  await expect(field(page, "Gordura")).toHaveValue("25,3")
  await expect(field(page, "Músculo")).toBeFocused()
})

test("focus advances from an empty form through the whole chain", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  await field(page, "Peso").focus()
  await page.keyboard.type("1024")
  await expect(field(page, "Gordura")).toBeFocused()
  await page.keyboard.type("253")
  await expect(field(page, "Músculo")).toBeFocused()
  await page.keyboard.type("401")
  await expect(field(page, "Metabolismo")).toBeFocused()
  await page.keyboard.type("1700")
  await expect(field(page, "Cintura")).toBeFocused()
  await page.keyboard.type("8455")
  await expect(field(page, "Sono")).toBeFocused()
  await page.keyboard.type("750")
  await expect(field(page, "Sono")).toBeFocused()
  await expect(field(page, "Sono")).toHaveValue("75,0")
})

test("body fat accepts at most three digits", async ({ page }) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  await field(page, "Gordura").pressSequentially("148")
  await expect(field(page, "Gordura")).toHaveValue("14,8")
  await expect(field(page, "Músculo")).toBeFocused()

  await field(page, "Gordura").pressSequentially("9")
  await expect(field(page, "Gordura")).toHaveValue("14,8")
})

test("Atualizar stays disabled until a field differs from the stored record", async ({
  page,
}) => {
  await mockApi(page, { records: [existingMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)

  const update = page.getByRole("button", { name: "Atualizar" })

  await expect(field(page, "Peso")).toHaveValue("72,0")
  await expect(update).toBeDisabled()

  // Retyping the stored 80,5 (3 digits, below the cap) restores the digits without advancing focus.
  await clearField(page, "Cintura")
  await expect(update).toBeEnabled()
  await field(page, "Cintura").pressSequentially("805")
  await expect(update).toBeDisabled()

  await page.getByRole("radio", { name: "5" }).click()
  await expect(update).toBeEnabled()
  await page.getByRole("radio", { name: "4" }).click()
  await expect(update).toBeDisabled()

  await page.getByLabel("Notas").fill("Em jejum.")
  await expect(update).toBeEnabled()
  await page.getByLabel("Notas").fill("Em jejum")
  await expect(update).toBeDisabled()
})

test("Salvar on a new day stays enabled and asks for the weight", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  const save = page.getByRole("button", { name: "Salvar" })

  await expect(save).toBeEnabled()
  await save.click()
  await expect(page.getByText("Informe o peso.")).toBeVisible()
})

test("typing into a stored full field changes nothing and keeps focus", async ({
  page,
}) => {
  await mockApi(page, { records: [existingMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await field(page, "Metabolismo").pressSequentially("5")
  await expect(field(page, "Metabolismo")).toHaveValue("1700")
  await expect(field(page, "Metabolismo")).toBeFocused()
})

test("returning to a filled field and retyping it never moves focus", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  await field(page, "Gordura").pressSequentially("148")
  await expect(field(page, "Músculo")).toBeFocused()

  await field(page, "Gordura").focus()
  await page.keyboard.press("Backspace")
  await page.keyboard.type("9")
  await expect(field(page, "Gordura")).toHaveValue("14,9")
  await expect(field(page, "Gordura")).toBeFocused()
})

test("the date button names its action and the caret opens the calendar", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await mockApi(page, { records: [existingMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)

  const dateButton = page.getByRole("button", {
    name: "Data da medida, qua, 10 jun, abrir calendário",
  })

  await expect(dateButton).toBeVisible()
  await dateButton.locator("svg").click()
  await expect(
    page.getByRole("dialog", { name: "Escolher data" }),
  ).toBeVisible()
})

test("the date sheet marks recorded days and disables future ones", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await mockApi(page, { records: [existingMeasurement, previousMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)
  await openDateSheet(page)

  await expect(
    page.getByRole("button", { name: /, 10 de junho de 2026.*, com medida$/ }),
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: /, 9 de junho de 2026.*, com medida$/ }),
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: /, 11 de junho de 2026/ }),
  ).not.toHaveAccessibleName(/com medida/)
  await expect(
    page.getByRole("button", { name: /, 13 de junho de 2026/ }),
  ).toBeDisabled()
  await expect(
    page.getByRole("button", { name: "Ir para o próximo mês" }),
  ).toHaveAttribute("aria-disabled", "true")
})

test("choosing a day in the date sheet closes it and loads that date", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await mockApi(page, { records: [existingMeasurement, previousMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)
  await openDateSheet(page)
  await page.getByRole("button", { name: /, 9 de junho de 2026/ }).click()

  await expect(page.getByRole("dialog", { name: "Escolher data" })).toHaveCount(
    0,
  )
  await expect(page).toHaveURL(`/entry?date=${PREVIOUS_DATE}`)
  await expect(page.getByText("Editando", { exact: true })).toBeVisible()
})

test("choosing a day in the date sheet with unsaved changes asks to discard", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await mockApi(page, { records: [existingMeasurement, previousMeasurement] })
  await page.goto(`/entry?date=${EXISTING_DATE}`)
  await expect(field(page, "Peso")).toHaveValue("72,0")
  await paste(page, "Peso", "72,5")
  await openDateSheet(page)
  await page.getByRole("button", { name: /, 9 de junho de 2026/ }).click()

  const dialog = page.getByRole("alertdialog", {
    name: "Descartar alterações?",
  })

  await expect(dialog).toBeVisible()
  await expect(page).toHaveURL(`/entry?date=${EXISTING_DATE}`)
  await dialog.getByRole("button", { name: "Descartar" }).click()
  await expect(page).toHaveURL(`/entry?date=${PREVIOUS_DATE}`)
})

const centralButton = (page: Page) =>
  page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link")
    .nth(2)

test("the central button edits today's record when it exists", async ({
  page,
}) => {
  await mockApi(page, { records: [createMeasurement({ date: getToday() })] })
  await page.goto("/")

  await expect(centralButton(page)).toHaveAttribute(
    "aria-label",
    "Editar medida de hoje",
  )
  await expect(centralButton(page)).toHaveAttribute(
    "href",
    `/entry?date=${getToday()}`,
  )
})

test("the central button registers while today's lookup is pending", async ({
  page,
}) => {
  await mockApi(page, {
    lookupDelayMs: 500,
    records: [createMeasurement({ date: getToday() })],
  })
  await page.goto("/")

  await expect(centralButton(page)).toHaveAttribute(
    "aria-label",
    "Registrar medida",
  )
  await expect(centralButton(page)).toHaveAttribute(
    "aria-label",
    "Editar medida de hoje",
  )
})

test("the central button follows creating and deleting today's record", async ({
  page,
}) => {
  await mockApi(page, { records: [previousMeasurement] })
  await page.goto("/")
  await expect(centralButton(page)).toHaveAttribute(
    "aria-label",
    "Registrar medida",
  )

  await centralButton(page).click()
  await field(page, "Peso").pressSequentially("724")
  await page.getByRole("button", { name: "Salvar" }).click()
  await expect(page).toHaveURL("/")
  await expect(centralButton(page)).toHaveAttribute(
    "aria-label",
    "Editar medida de hoje",
  )

  await centralButton(page).click()
  await page.getByRole("button", { name: "Excluir medida" }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Excluir" })
    .click()
  await expect(page).toHaveURL("/")
  await expect(centralButton(page)).toHaveAttribute(
    "aria-label",
    "Registrar medida",
  )
})

test("hidden fields leave Entry, and their empty sections with them", async ({
  page,
}) => {
  await mockApi(page, {
    measurementFields: ["musclePercentage", "restingMetabolismKcal", "notes"],
  })
  await page.goto("/entry?date=2026-06-10")

  await expect(field(page, "Peso")).toBeVisible()
  await expect(field(page, "Músculo")).toBeVisible()
  await expect(field(page, "Metabolismo")).toBeVisible()
  await expect(page.getByLabel("Notas")).toBeVisible()
  await expect(field(page, "Gordura")).toHaveCount(0)
  await expect(field(page, "Cintura")).toHaveCount(0)
  await expect(field(page, "Sono")).toHaveCount(0)
  await expect(page.getByRole("radio", { name: "4" })).toHaveCount(0)
  await expect(page.getByRole("heading", { name: "Medidas" })).toHaveCount(0)
  await expect(
    page.getByRole("heading", { name: "Como você está" }),
  ).toHaveCount(0)
})

test("a section with every field hidden is not rendered, and Notas follows", async ({
  page,
}) => {
  await mockApi(page, { measurementFields: [] })
  await page.goto("/entry?date=2026-06-10")

  await expect(field(page, "Peso")).toBeVisible()
  await expect(page.getByRole("heading", { name: "Balança" })).toBeVisible()
  for (const heading of ["Medidas", "Como você está", "Notas"]) {
    await expect(page.getByRole("heading", { name: heading })).toHaveCount(0)
  }
})

test("a record with a value in a hidden field shows it filled and saves it", async ({
  page,
}) => {
  const state = await mockApi(page, {
    measurementFields: [],
    records: [existingMeasurement],
  })

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await expect(field(page, "Gordura")).toHaveValue("20,0")
  await expect(field(page, "Músculo")).toHaveValue("40,0")
  await expect(field(page, "Cintura")).toHaveValue("80,5")
  await expect(page.getByLabel("Notas")).toHaveValue("Em jejum")

  const calculated = page.getByRole("group", {
    name: "Valores calculados, somente leitura",
  })

  await expect(calculated).toContainText("14,4kg")

  await clearField(page, "Peso")
  await field(page, "Peso").pressSequentially("731")
  await page.getByRole("button", { name: "Atualizar" }).click()

  await expect(page).toHaveURL("/")
  expect(state.puts[0].body).toEqual({
    alcohol: null,
    bodyFatPercentage: 20,
    disposition: 4,
    energy: null,
    musclePercentage: 40,
    notes: "Em jejum",
    offProtocol: null,
    restingMetabolismKcal: 1700,
    sick: null,
    jointPain: {},
    sleepHours: 7.5,
    waistCm: 80.5,
    weightKg: 73.1,
  })
})

test("a new record sends null for hidden fields", async ({ page }) => {
  const state = await mockApi(page, { measurementFields: [] })

  await page.goto("/entry?date=2026-06-10")
  await field(page, "Peso").pressSequentially("731")
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page).toHaveURL("/")
  expect(state.puts[0].body).toEqual({
    alcohol: null,
    bodyFatPercentage: null,
    disposition: null,
    energy: null,
    musclePercentage: null,
    notes: null,
    offProtocol: null,
    restingMetabolismKcal: null,
    sick: null,
    jointPain: {},
    sleepHours: null,
    waistCm: null,
    weightKg: 73.1,
  })
})

test("focus skips hidden fields", async ({ page }) => {
  await mockApi(page, {
    measurementFields: ["restingMetabolismKcal", "sleepHours"],
  })
  await page.goto("/entry?date=2026-06-10")

  await field(page, "Peso").focus()
  await page.keyboard.type("1024")
  await expect(field(page, "Metabolismo")).toBeFocused()
  await page.keyboard.type("1700")
  await expect(field(page, "Sono")).toBeFocused()
  await page.keyboard.type("750")
  await expect(field(page, "Sono")).toBeFocused()
})

test("turning Gordura off in Settings removes it from Entry, and on brings it back", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/tokens", (route) => json(route, { items: [] }))

  const bodyFatSwitch = page
    .getByRole("region", { name: "Campos do registro" })
    .getByRole("switch", { name: "Gordura" })

  await page.goto("/settings/fields")
  await bodyFatSwitch.click()
  await expect(bodyFatSwitch).not.toBeChecked()

  await page.goto("/entry?date=2026-06-10")
  await expect(field(page, "Peso")).toBeVisible()
  await expect(field(page, "Gordura")).toHaveCount(0)

  await page.goto("/settings/fields")
  await expect(bodyFatSwitch).not.toBeChecked()
  await bodyFatSwitch.click()
  await expect(bodyFatSwitch).toBeChecked()

  await page.goto("/entry?date=2026-06-10")
  await expect(field(page, "Gordura")).toBeVisible()
})

test("the body-state fields are hidden until enabled", async ({ page }) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  await expect(field(page, "Peso")).toBeVisible()
  await expect(
    page.getByRole("heading", { name: "Como você está" }),
  ).toBeVisible()
  for (const name of ["Energia", "Álcool"]) {
    await expect(page.getByRole("radiogroup", { name })).toHaveCount(0)
  }
  await expect(page.getByRole("heading", { name: "Contexto" })).toHaveCount(0)
  await expect(page.getByLabel("Pesagem fora do padrão")).toHaveCount(0)
  await expect(page.getByLabel("Doente / com sintomas")).toHaveCount(0)
})

test("a record sets every body-state field, with captions, and saves them", async ({
  page,
}) => {
  const state = await mockApi(page, {
    measurementFields: [
      "disposition",
      "energy",
      "alcohol",
      "offProtocol",
      "sick",
    ],
  })

  await page.goto("/entry?date=2026-06-10")
  await field(page, "Peso").pressSequentially("731")

  await expect(page.getByText("agora, ao acordar")).toBeVisible()
  await expect(page.getByText("ontem, ao longo do dia")).toBeVisible()
  await expect(
    page.getByText("outro horário, após comer/beber/treinar ou outra balança"),
  ).toBeVisible()
  await expect(
    page.getByText(
      "ontem; 1 dose = lata de cerveja, taça de vinho ou dose de destilado",
    ),
  ).toBeVisible()
  for (const label of ["Sem energia", "Com energia"]) {
    await expect(page.getByText(label)).toBeVisible()
  }

  await page
    .getByRole("radiogroup", { name: "Energia" })
    .getByRole("radio", { name: "2" })
    .click()
  await page
    .getByRole("radiogroup", { name: "Álcool" })
    .getByRole("radio", { name: /Moderado/ })
    .click()
  await page.getByLabel("Pesagem fora do padrão").click()
  await page.getByLabel("Doente / com sintomas").click()
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page).toHaveURL("/")
  expect(state.puts[0].body).toMatchObject({
    alcohol: 2,
    energy: 2,
    offProtocol: true,
    sick: true,
    weightKg: 73.1,
  })
})

test("the Contexto section sits between Como você está and Notas", async ({
  page,
}) => {
  await mockApi(page, { measurementFields: ["disposition", "sick", "notes"] })
  await page.goto("/entry?date=2026-06-10")

  const headings = await page
    .getByRole("heading", { level: 2 })
    .allTextContents()

  expect(headings.indexOf("Como você está")).toBeLessThan(
    headings.indexOf("Contexto"),
  )
  expect(headings.indexOf("Contexto")).toBeLessThan(headings.indexOf("Notas"))
  await expect(page.getByLabel("Pesagem fora do padrão")).toHaveCount(0)
})

test("tapping the selected body-state segment clears it", async ({ page }) => {
  const state = await mockApi(page, { measurementFields: ["alcohol"] })

  await page.goto("/entry?date=2026-06-10")
  await field(page, "Peso").pressSequentially("731")

  const zero = page
    .getByRole("radiogroup", { name: "Álcool" })
    .getByRole("radio", { name: /Nenhum/ })

  await zero.click()
  await expect(zero).toHaveAttribute("aria-checked", "true")
  await zero.click()
  await expect(zero).toHaveAttribute("aria-checked", "false")
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page).toHaveURL("/")
  expect(state.puts[0].body).toMatchObject({ alcohol: null })
})

test("unchecking a flag sends null for it", async ({ page }) => {
  const state = await mockApi(page, {
    measurementFields: ["sick"],
    records: [createMeasurement({ date: EXISTING_DATE, sick: true })],
  })

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  const sick = page.getByLabel("Doente / com sintomas")

  await expect(sick).toBeChecked()
  await sick.click()
  await page.getByRole("button", { name: "Atualizar" }).click()

  await expect(page).toHaveURL("/")
  expect(state.puts[0].body).toMatchObject({ sick: null })
})

test("a stored body-state value in a hidden field shows and is kept on save", async ({
  page,
}) => {
  const state = await mockApi(page, {
    measurementFields: [],
    records: [
      createMeasurement({
        alcohol: 0,
        date: EXISTING_DATE,
        energy: 4,
        offProtocol: true,
      }),
    ],
  })

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await expect(
    page
      .getByRole("radiogroup", { name: "Energia" })
      .getByRole("radio", { name: "4" }),
  ).toHaveAttribute("aria-checked", "true")
  await expect(
    page
      .getByRole("radiogroup", { name: "Álcool" })
      .getByRole("radio", { name: /Nenhum/ }),
  ).toHaveAttribute("aria-checked", "true")
  await expect(page.getByLabel("Pesagem fora do padrão")).toBeChecked()
  await expect(page.getByLabel("Doente / com sintomas")).toHaveCount(0)

  await clearField(page, "Peso")
  await field(page, "Peso").pressSequentially("731")
  await page.getByRole("button", { name: "Atualizar" }).click()

  await expect(page).toHaveURL("/")
  expect(state.puts[0].body).toMatchObject({
    alcohol: 0,
    energy: 4,
    offProtocol: true,
    sick: null,
  })
})

test("the previous day's body-state values show as hints", async ({ page }) => {
  await mockApi(page, {
    measurementFields: ["energy", "alcohol"],
    records: [
      createMeasurement({ alcohol: 1, date: PREVIOUS_DATE, energy: 5 }),
    ],
  })

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await expect(page.getByText("anterior: 5")).toBeVisible()
  await expect(page.getByText("anterior: Pouco")).toBeVisible()
})

test("Álcool's four two-line segments fit a 390 px screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApi(page, { measurementFields: ["alcohol"] })
  await page.goto("/entry?date=2026-06-10")

  const group = page.getByRole("radiogroup", { name: "Álcool" })
  const groupBox = await group.boundingBox()

  for (const radio of await group.getByRole("radio").all()) {
    const box = await radio.boundingBox()

    expect(box && groupBox && box.x >= groupBox.x - 1).toBe(true)
    expect(
      box && groupBox && box.x + box.width <= groupBox.x + groupBox.width + 1,
    ).toBe(true)
    expect(
      await radio.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true)
  }
})

const jointScale = (page: Page, name: string) =>
  page.getByRole("radiogroup", { name })
const jointPicker = (page: Page) =>
  page.getByRole("button", { name: "Escolher articulações" })

/** Opens the joint sheet, toggles each joint and closes it. */
async function toggleJoints(page: Page, names: string[]) {
  await jointPicker(page).click()

  const sheet = page.getByRole("dialog", { name: "Articulações com dor" })

  for (const name of names) {
    await sheet.getByRole("checkbox", { name }).click()
  }

  await sheet.getByRole("button", { name: "Pronto" }).click()
  await expect(sheet).toHaveCount(0)
}

test("Dor articular is hidden by default and shows with no joint picked when enabled", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/entry?date=2026-06-10")

  await expect(page.getByText("Dor articular")).toHaveCount(0)

  await mockApi(page, { measurementFields: ["jointPain"] })
  await page.goto("/entry?date=2026-06-11")

  await expect(page.getByText("Como você está")).toBeVisible()
  await expect(page.getByText("Dor articular")).toBeVisible()
  await expect(jointPicker(page)).toHaveText("Adicionar")
  await expect(page.getByRole("radiogroup")).toHaveCount(0)
})

test("picked joints get a 1 to 5 scale each, saved together", async ({
  page,
}) => {
  const state = await mockApi(page, {
    measurementFields: ["jointPain"],
    records: [
      createMeasurement({ date: PREVIOUS_DATE, jointPain: { kneeRight: 3 } }),
    ],
  })

  await page.goto("/entry?date=2026-06-10")
  await toggleJoints(page, ["Joelho direito", "Ombro esquerdo"])

  const knee = jointScale(page, "Joelho direito")
  const shoulder = jointScale(page, "Ombro esquerdo")

  await expect(jointPicker(page)).toHaveText("Editar")
  await expect(knee.getByRole("radio")).toHaveText(["1", "2", "3", "4", "5"])
  await expect(page.getByText("anterior: 3")).toBeVisible()
  await expect(page.getByText("Leve")).toHaveCount(2)
  await expect(page.getByText("Forte")).toHaveCount(2)
  // Catalog order: the shoulder comes before the knee, whatever the picking order.
  expect(
    await page
      .getByRole("radiogroup")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("aria-labelledby")),
      ),
  ).toEqual(["joint-pain-shoulderLeft-label", "joint-pain-kneeRight-label"])

  await field(page, "Peso").pressSequentially("731")
  await knee.getByRole("radio", { name: "1" }).click()
  await shoulder.getByRole("radio", { name: "4" }).click()
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page).toHaveURL("/")
  expect((state.puts[0].body as { jointPain: unknown }).jointPain).toEqual({
    kneeRight: 1,
    shoulderLeft: 4,
  })
})

test("a picked joint left without a level, cleared or unpicked is not sent", async ({
  page,
}) => {
  const state = await mockApi(page, {
    measurementFields: ["jointPain"],
    records: [
      createMeasurement({
        date: EXISTING_DATE,
        jointPain: { hipLeft: 5, kneeRight: 2, neck: 1 },
      }),
    ],
  })

  await page.goto(`/entry?date=${EXISTING_DATE}`)
  await expect(page.getByRole("radiogroup")).toHaveCount(3)

  const selected = jointScale(page, "Joelho direito").getByRole("radio", {
    name: "2",
  })

  await expect(selected).toHaveAttribute("aria-checked", "true")
  await selected.click()
  await expect(selected).toHaveAttribute("aria-checked", "false")
  await toggleJoints(page, ["Quadril esquerdo", "Tornozelo direito"])
  await expect(jointScale(page, "Quadril esquerdo")).toHaveCount(0)
  await expect(jointScale(page, "Tornozelo direito")).toBeVisible()
  await page.getByRole("button", { name: "Atualizar" }).click()

  await expect(page).toHaveURL("/")
  expect((state.puts[0].body as { jointPain: unknown }).jointPain).toEqual({
    neck: 1,
  })
})

test("a record with joint pain shows the field while it is hidden and keeps the levels on save", async ({
  page,
}) => {
  const state = await mockApi(page, {
    measurementFields: [],
    records: [
      createMeasurement({
        date: EXISTING_DATE,
        jointPain: { hipRight: 1, kneeRight: 4 },
      }),
    ],
  })

  await page.goto(`/entry?date=${EXISTING_DATE}`)

  await expect(page.getByRole("radiogroup")).toHaveCount(2)
  await expect(
    jointScale(page, "Quadril direito").getByRole("radio", { name: "1" }),
  ).toHaveAttribute("aria-checked", "true")

  await clearField(page, "Peso")
  await field(page, "Peso").pressSequentially("731")
  await page.getByRole("button", { name: "Atualizar" }).click()

  await expect(page).toHaveURL("/")
  expect((state.puts[0].body as { jointPain: unknown }).jointPain).toEqual({
    hipRight: 1,
    kneeRight: 4,
  })
})
