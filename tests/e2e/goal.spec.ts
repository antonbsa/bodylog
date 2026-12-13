import type {
  Goal,
  GoalInput,
  GoalMetricValues,
  GoalStartBound,
} from "../../contracts/goals"
import {
  expect,
  type Page,
  type Route,
  signedInSession,
  test,
} from "./fixtures"

// Fixed with page.clock, so the deadline is a day of the next month
const NOW = new Date(2026, 5, 12, 12)
const DEADLINE = "2026-07-15"
const PAST_START_WEIGHT_KG = 83

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })
}

/** A stateful `/api/goal` mock (not `/api/goals`, which the glob doesn't match), recording each PUT body. */
async function mockGoalApi(
  page: Page,
  options: {
    initial?: Goal | null
    minStart?: GoalStartBound | null
    putError?: { code: string; params?: Record<string, number | string> }
    startWeightKg?: number
  } = {},
) {
  let goal = options.initial ?? null
  const startReference: GoalMetricValues = {
    bodyFatPercentage: 22,
    musclePercentage: null,
    waistCm: 90,
    weightKg: options.startWeightKg ?? 80,
  }
  const puts: GoalInput[] = []
  const referenceQueries: Array<string | null> = []
  let deletes = 0

  await page.clock.setFixedTime(NOW)

  await page.route("**/api/auth/session", (route) =>
    json(route, signedInSession),
  )
  await page.route("**/api/tokens", (route) => json(route, { items: [] }))
  // A regex, since the glob "**/api/goal" doesn't match a `?startDate=` query
  await page.route(/\/api\/goal(\?.*)?$/, (route) => {
    const method = route.request().method()

    if (method === "PUT") {
      puts.push(route.request().postDataJSON() as GoalInput)

      if (options.putError) {
        return json(
          route,
          {
            action: "Revise os dados da meta e tente novamente.",
            code: options.putError.code,
            message: "The goal breaks a rule.",
            name: "ValidationError",
            params: options.putError.params,
            statusCode: 400,
          },
          400,
        )
      }

      const input = puts[puts.length - 1]

      goal = {
        deadline: null,
        id: "g1",
        startBodyFatPercentage: input.targetBodyFatPercentage ? 22 : null,
        startMusclePercentage: null,
        startWaistCm: input.targetWaistCm ? 90 : null,
        startWeightKg: 80,
        startDate: "2026-06-10",
        endDate: null,
        targetBodyFatPercentage: null,
        targetMusclePercentage: null,
        targetWaistCm: null,
        toleranceKg: null,
        weeklyRateKg: null,
        ...input,
      } as Goal

      return json(route, { goal })
    }

    if (method === "DELETE") {
      deletes += 1
      goal = null

      return json(route, { ok: true })
    }

    // A past start has its own reference, so the preview can tell the dates apart
    const startDate = new URL(route.request().url()).searchParams.get(
      "startDate",
    )

    referenceQueries.push(startDate)

    return json(route, {
      goal,
      minStart: options.minStart ?? null,
      startReference: startDate
        ? { ...startReference, weightKg: PAST_START_WEIGHT_KG }
        : startReference,
    })
  })

  return { deletes: () => deletes, puts, referenceQueries }
}

const toast = (page: Page) =>
  page.locator('[data-slot="toast-region"]').getByRole("status")
const section = (page: Page) => page.getByRole("region", { name: "Meta" })
const form = (page: Page) => page.locator("#goal-form")
const save = (page: Page) => page.getByRole("button", { name: "Salvar" })

async function openGoalPage(page: Page, action: "Definir meta" | "Editar") {
  await page.goto("/settings")
  await section(page).getByRole("button", { name: action }).click()
  await expect(page).toHaveURL("/meta")
}

test("defines a Perder goal with a deadline from the calendar and a secondary target", async ({
  page,
}) => {
  const mock = await mockGoalApi(page)

  await openGoalPage(page, "Definir meta")
  await expect(
    page.getByRole("heading", { level: 1, name: "Definir meta" }),
  ).toBeVisible()
  await expect(
    page.getByRole("group", { name: "Resumo da meta" }),
  ).toContainText("80,0")

  await form(page).getByLabel("Peso alvo").pressSequentially("720")
  await expect(
    page.getByRole("group", { name: "Resumo da meta" }),
  ).toContainText("8,0 kg até o alvo")
  await form(page).getByRole("radio", { name: "Prazo", exact: true }).click()
  await page
    .getByRole("button", {
      name: "Data do prazo, não escolhida, abrir calendário",
    })
    .click()

  const calendar = page.getByRole("dialog", { name: "Escolher data" })

  await expect(
    calendar.getByRole("button", { name: /, 12 de junho de 2026/ }),
  ).toBeDisabled()
  await calendar.getByRole("button", { name: "Ir para o próximo mês" }).click()
  await calendar.getByRole("button", { name: /, 15 de julho de 2026/ }).click()
  await expect(calendar).toHaveCount(0)
  await expect(
    page.getByRole("button", {
      name: "Data do prazo, 15/07/2026, abrir calendário",
    }),
  ).toBeVisible()

  await expect(form(page).getByText("atual: 22,0")).toBeVisible()
  await form(page)
    .getByRole("textbox", { name: "Gordura corporal" })
    .pressSequentially("150")
  await save(page).click()

  await expect(page).toHaveURL("/settings")
  await expect(toast(page)).toHaveText("Meta salva.")
  await expect(section(page)).toContainText("Perder · 72,0 kg")
  await expect(section(page)).toContainText("Prazo 15/07/2026")
  await expect(section(page)).toContainText("15,0 %")
  expect(mock.puts).toEqual([
    {
      deadline: DEADLINE,
      targetBodyFatPercentage: 15,
      targetMusclePercentage: null,
      targetWaistCm: null,
      targetWeightKg: 72,
      startDate: "2026-06-12",
      toleranceKg: null,
      type: "lose",
      weeklyRateKg: null,
    },
  ])
})

test("editing opens the page prefilled and saves the new values", async ({
  page,
}) => {
  const mock = await mockGoalApi(page, {
    initial: {
      deadline: null,
      endDate: null,
      id: "g1",
      startBodyFatPercentage: null,
      startDate: "2026-06-01",
      startMusclePercentage: null,
      startWaistCm: null,
      startWeightKg: 80,
      targetBodyFatPercentage: null,
      targetMusclePercentage: null,
      targetWaistCm: 85,
      targetWeightKg: 72,
      toleranceKg: null,
      type: "lose",
      weeklyRateKg: 0.5,
    },
  })

  await page.goto("/settings")
  await expect(section(page)).toContainText("0,5 kg por semana")
  await section(page).getByRole("button", { name: "Editar" }).click()

  await expect(
    page.getByRole("heading", { level: 1, name: "Editar meta" }),
  ).toBeVisible()
  await expect(form(page).getByLabel("Peso alvo")).toHaveValue("72,0")
  await expect(form(page).getByLabel("Ritmo semanal")).toHaveValue("0,50")
  await expect(form(page).getByLabel("Cintura")).toHaveValue("85,0")
  await expect(save(page)).toBeDisabled()

  await form(page).getByLabel("Peso alvo").press("Backspace")
  await form(page).getByLabel("Peso alvo").pressSequentially("5")
  await expect(save(page)).toBeEnabled()
  await save(page).click()

  await expect(page).toHaveURL("/settings")
  await expect(section(page)).toContainText("Perder · 72,5 kg")
  expect(mock.puts).toHaveLength(1)
  expect(mock.puts[0]).toMatchObject({
    startDate: "2026-06-01",
    targetWaistCm: 85,
    targetWeightKg: 72.5,
    weeklyRateKg: 0.5,
  })
})

test("a goal can start on a past day, with its reference and the request carrying the date", async ({
  page,
}) => {
  const mock = await mockGoalApi(page, {
    minStart: { date: "2026-06-03", reason: "first_weight" },
  })

  await openGoalPage(page, "Definir meta")

  const summary = page.getByRole("group", { name: "Resumo da meta" })
  const startButton = page.getByRole("button", {
    name: "Início da meta, 12/06/2026, abrir calendário",
  })

  await expect(summary).toContainText("Atual")
  await form(page).getByLabel("Peso alvo").pressSequentially("720")
  await startButton.click()

  const calendar = page.getByRole("dialog", { name: "Escolher data" })

  await expect(
    calendar.getByRole("button", { name: /, 2 de junho de 2026/ }),
  ).toBeDisabled()
  await expect(
    calendar.getByRole("button", { name: /, 13 de junho de 2026/ }),
  ).toBeDisabled()
  await calendar.getByRole("button", { name: /, 5 de junho de 2026/ }).click()

  await expect(
    page.getByRole("button", {
      name: "Início da meta, 05/06/2026, abrir calendário",
    }),
  ).toBeVisible()
  await expect(summary).toContainText("Em 05/06")
  await expect(summary).toContainText("83,0")
  await expect(summary).toContainText("11,0 kg até o alvo")
  expect(mock.referenceQueries).toContain("2026-06-05")

  await save(page).click()
  await expect(page).toHaveURL("/settings")
  expect(mock.puts).toHaveLength(1)
  expect(mock.puts[0]).toMatchObject({
    startDate: "2026-06-05",
    targetWeightKg: 72,
  })
})

test("changing only the start date of an edited goal makes it savable", async ({
  page,
}) => {
  const mock = await mockGoalApi(page, {
    initial: {
      deadline: null,
      endDate: null,
      id: "g1",
      startBodyFatPercentage: null,
      startDate: "2026-06-01",
      startMusclePercentage: null,
      startWaistCm: null,
      startWeightKg: 80,
      targetBodyFatPercentage: null,
      targetMusclePercentage: null,
      targetWaistCm: null,
      targetWeightKg: 72,
      toleranceKg: null,
      type: "lose",
      weeklyRateKg: null,
    },
  })

  await openGoalPage(page, "Editar")
  await expect(
    page.getByRole("button", {
      name: "Início da meta, 01/06/2026, abrir calendário",
    }),
  ).toBeVisible()
  await expect(save(page)).toBeDisabled()

  await page
    .getByRole("button", {
      name: "Início da meta, 01/06/2026, abrir calendário",
    })
    .click()
  await page
    .getByRole("dialog", { name: "Escolher data" })
    .getByRole("button", { name: /, 12 de junho de 2026/ })
    .click()
  await expect(save(page)).toBeEnabled()
  await save(page).click()

  await expect(page).toHaveURL("/settings")
  expect(mock.puts[0]).toMatchObject({ startDate: "2026-06-12" })
})

test("Manter asks for a tolerance and hides the pace", async ({ page }) => {
  const mock = await mockGoalApi(page)

  await openGoalPage(page, "Definir meta")

  await expect(form(page).getByRole("radio", { name: "Nenhum" })).toBeVisible()
  await form(page).getByRole("radio", { name: "Manter" }).click()
  await expect(form(page).getByRole("radio", { name: "Nenhum" })).toBeHidden()
  await expect(form(page).getByLabel("Tolerância")).toBeVisible()
  await expect(form(page).getByLabel("Peso alvo")).toHaveValue("80,0")

  await save(page).click()

  await expect(
    form(page).getByText("Informe uma tolerância maior que zero."),
  ).toBeVisible()
  await expect(form(page).getByLabel("Tolerância")).toBeFocused()
  expect(mock.puts).toEqual([])

  await form(page).getByLabel("Tolerância").pressSequentially("10")
  await expect(form(page).getByText("Para cada lado do alvo.")).toBeVisible()
  await expect(
    page.getByRole("group", { name: "Resumo da meta" }),
  ).toContainText("Faixa de 79,0 a 81,0 kg")

  const weight = form(page).getByLabel("Peso alvo")

  for (let digit = 0; digit < 3; digit += 1) {
    await weight.press("Backspace")
  }
  await weight.pressSequentially("750")
  await expect(
    form(page).getByText("Atual: 80 kg, fora da faixa. Use Perder."),
  ).toBeVisible()

  await save(page).click()

  await expect(page).toHaveURL("/settings")
  await expect(section(page)).toContainText("Manter · 75,0 kg")
  await expect(section(page)).toContainText("± 1,0 kg")
  expect(mock.puts[0]).toMatchObject({
    deadline: null,
    toleranceKg: 1,
    type: "maintain",
    weeklyRateKg: null,
  })
})

test("a chosen deadline left empty is flagged on its row", async ({ page }) => {
  const mock = await mockGoalApi(page)

  await openGoalPage(page, "Definir meta")
  await form(page).getByLabel("Peso alvo").pressSequentially("720")
  await form(page).getByRole("radio", { name: "Prazo", exact: true }).click()
  await save(page).click()

  const deadline = page.getByRole("button", { name: /^Data do prazo/ })

  await expect(deadline).toHaveAccessibleDescription("Escolha a data do prazo.")
  await expect(deadline).toBeFocused()
  expect(mock.puts).toEqual([])
})

test("a target on the wrong side of the current weight is flagged in the field without sending", async ({
  page,
}) => {
  const mock = await mockGoalApi(page)

  await openGoalPage(page, "Definir meta")
  await form(page).getByRole("radio", { name: "Ganhar" }).click()
  await form(page).getByLabel("Peso alvo").pressSequentially("700")
  await save(page).click()

  await expect(form(page).getByLabel("Peso alvo")).toHaveAttribute(
    "aria-invalid",
    "true",
  )
  await expect(form(page).getByLabel("Peso alvo")).toHaveAccessibleDescription(
    /Para ganhar peso, a meta precisa ser maior que o peso atual \(80 kg\)\./,
  )
  expect(mock.puts).toEqual([])
})

test("an API error shows as a toast and keeps the page open", async ({
  page,
}) => {
  // The mock's start weight lets the form pass, so only the API rejects it
  const mock = await mockGoalApi(page, {
    putError: {
      code: "GOAL_LOSE_TARGET_NOT_BELOW_CURRENT",
      params: { current: 80 },
    },
    startWeightKg: 90,
  })

  await openGoalPage(page, "Definir meta")
  await save(page).click()
  await expect(form(page).getByText("Informe o peso alvo.")).toBeVisible()
  expect(mock.puts).toEqual([])

  await form(page).getByLabel("Peso alvo").pressSequentially("850")
  await save(page).click()

  await expect(page.locator('[data-slot="toast-region"]')).toContainText(
    "a meta precisa ser menor",
  )
  await expect(page).toHaveURL("/meta")
  expect(mock.puts).toHaveLength(1)
})

test("Cancelar asks before discarding typed values and returns to Settings", async ({
  page,
}) => {
  await mockGoalApi(page)

  await openGoalPage(page, "Definir meta")
  await page.getByRole("button", { name: "Cancelar" }).click()
  await expect(page).toHaveURL("/settings")

  await section(page).getByRole("button", { name: "Definir meta" }).click()
  await form(page).getByLabel("Peso alvo").pressSequentially("720")
  await page.getByRole("button", { name: "Cancelar" }).click()

  const dialog = page.getByRole("alertdialog", {
    name: "Descartar alterações?",
  })

  await dialog.getByRole("button", { name: "Continuar editando" }).click()
  await expect(page).toHaveURL("/meta")
  await expect(form(page).getByLabel("Peso alvo")).toHaveValue("72,0")

  await page.getByRole("button", { name: "Cancelar" }).click()
  await dialog.getByRole("button", { name: "Descartar" }).click()
  await expect(page).toHaveURL("/settings")
})

test("ending the goal asks for confirmation and returns to Definir meta", async ({
  page,
}) => {
  const mock = await mockGoalApi(page, {
    initial: {
      deadline: null,
      endDate: null,
      id: "g1",
      startBodyFatPercentage: null,
      startDate: "2026-06-01",
      startMusclePercentage: null,
      startWaistCm: null,
      startWeightKg: 80,
      targetBodyFatPercentage: null,
      targetMusclePercentage: null,
      targetWaistCm: null,
      targetWeightKg: 72,
      toleranceKg: null,
      type: "lose",
      weeklyRateKg: null,
    },
  })

  await page.goto("/settings")
  await section(page).getByRole("button", { name: "Encerrar meta" }).click()

  const dialog = page.getByRole("alertdialog", { name: "Encerrar meta?" })

  await dialog.getByRole("button", { name: "Cancelar" }).click()
  expect(mock.deletes()).toBe(0)
  await expect(section(page)).toContainText("Perder · 72,0 kg")

  await section(page).getByRole("button", { name: "Encerrar meta" }).click()
  await dialog.getByRole("button", { name: "Encerrar" }).click()

  await expect(dialog).toBeHidden()
  await expect(toast(page)).toHaveText("Meta encerrada.")
  await expect(
    section(page).getByRole("button", { name: "Definir meta" }),
  ).toBeVisible()
  expect(mock.deletes()).toBe(1)
})
