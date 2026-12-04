import type { Goal, GoalInput, GoalMetricValues } from "../../types/goals"
import {
  expect,
  type Page,
  type Route,
  signedInSession,
  test,
} from "./fixtures"

const DEADLINE = "2099-03-15"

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
    putError?: string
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
  let deletes = 0

  await page.route("**/api/auth/session", (route) =>
    json(route, signedInSession),
  )
  await page.route("**/api/tokens", (route) => json(route, { items: [] }))
  await page.route("**/api/goal", (route) => {
    const method = route.request().method()

    if (method === "PUT") {
      puts.push(route.request().postDataJSON() as GoalInput)

      if (options.putError) {
        return json(
          route,
          {
            action: "Revise os dados da meta e tente novamente.",
            message: options.putError,
            name: "ValidationError",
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

    return json(route, { goal, startReference })
  })

  return { deletes: () => deletes, puts }
}

const toast = (page: Page) =>
  page.locator('[data-slot="toast-region"]').getByRole("status")
const goalDialog = (page: Page) => page.getByRole("dialog", { name: /meta$/ })
const section = (page: Page) => page.getByRole("region", { name: "Meta" })

test("defines a Perder goal with a deadline and a secondary target", async ({
  page,
}) => {
  const mock = await mockGoalApi(page)

  await page.goto("/ajustes")
  await section(page).getByRole("button", { name: "Definir meta" }).click()

  const dialog = goalDialog(page)

  await dialog.getByLabel("Peso alvo").pressSequentially("720")
  await dialog.getByRole("radio", { name: "Prazo", exact: true }).click()
  await dialog.getByLabel("Data do prazo").pressSequentially("15032099")
  await expect(dialog.getByLabel("Data do prazo")).toHaveValue("15/03/2099")
  await dialog.getByRole("button", { name: "+ Adicionar alvo" }).click()
  await dialog.getByRole("button", { name: "Gordura corporal" }).click()
  await dialog
    .getByRole("textbox", { name: "Gordura corporal" })
    .pressSequentially("150")
  await dialog.getByRole("button", { name: "Salvar" }).click()

  await expect(dialog).toBeHidden()
  await expect(toast(page)).toHaveText("Meta salva.")
  await expect(section(page)).toContainText("Perder · 72,0 kg")
  await expect(section(page)).toContainText("Prazo 15/03/2099")
  await expect(section(page)).toContainText("15,0 %")
  expect(mock.puts).toEqual([
    {
      deadline: DEADLINE,
      targetBodyFatPercentage: 15,
      targetMusclePercentage: null,
      targetWaistCm: null,
      targetWeightKg: 72,
      toleranceKg: null,
      type: "lose",
      weeklyRateKg: null,
    },
  ])
})

test("editing opens the form prefilled and saves the new values", async ({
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
      weeklyRateKg: 0.5,
    },
  })

  await page.goto("/ajustes")
  await expect(section(page)).toContainText("0,5 kg por semana")
  await section(page).getByRole("button", { name: "Editar" }).click()

  const dialog = goalDialog(page)

  await expect(dialog.getByLabel("Peso alvo")).toHaveValue("72,0")
  await expect(dialog.getByLabel("Ritmo semanal")).toHaveValue("0,50")

  await dialog.getByLabel("Peso alvo").press("Backspace")
  await dialog.getByLabel("Peso alvo").pressSequentially("5")
  await dialog.getByRole("button", { name: "Salvar" }).click()

  await expect(dialog).toBeHidden()
  await expect(section(page)).toContainText("Perder · 72,5 kg")
  expect(mock.puts).toHaveLength(1)
  expect(mock.puts[0]).toMatchObject({
    targetWeightKg: 72.5,
    weeklyRateKg: 0.5,
  })
})

test("Manter asks for a tolerance and hides the pace", async ({ page }) => {
  const mock = await mockGoalApi(page)

  await page.goto("/ajustes")
  await section(page).getByRole("button", { name: "Definir meta" }).click()

  const dialog = goalDialog(page)

  await expect(dialog.getByRole("radio", { name: "Sem prazo" })).toBeVisible()
  await dialog.getByRole("radio", { name: "Manter" }).click()
  await expect(dialog.getByRole("radio", { name: "Sem prazo" })).toBeHidden()
  await expect(dialog.getByLabel("Tolerância")).toBeVisible()
  await expect(dialog.getByLabel("Peso alvo")).toHaveValue("80,0")

  await dialog.getByRole("button", { name: "Salvar" }).click()

  await expect(
    dialog.getByText("Informe uma tolerância maior que zero."),
  ).toBeVisible()
  expect(mock.puts).toEqual([])

  await dialog.getByLabel("Tolerância").pressSequentially("10")
  await expect(
    dialog.getByText("Faixa: peso alvo menos e mais a tolerância."),
  ).toBeVisible()

  const weight = dialog.getByLabel("Peso alvo")

  for (let digit = 0; digit < 3; digit += 1) {
    await weight.press("Backspace")
  }
  await weight.pressSequentially("750")
  await expect(
    dialog.getByText("Atual: 80 kg, fora da faixa. Use Perder."),
  ).toBeVisible()

  await dialog.getByRole("button", { name: "Salvar" }).click()

  await expect(dialog).toBeHidden()
  await expect(section(page)).toContainText("Manter · 75,0 kg")
  await expect(section(page)).toContainText("± 1,0 kg")
  expect(mock.puts[0]).toMatchObject({
    deadline: null,
    toleranceKg: 1,
    type: "maintain",
    weeklyRateKg: null,
  })
})

test("a secondary target can be added, then removed, and the add list follows", async ({
  page,
}) => {
  await mockGoalApi(page)

  await page.goto("/ajustes")
  await section(page).getByRole("button", { name: "Definir meta" }).click()

  const dialog = goalDialog(page)
  const add = dialog.getByRole("button", { name: "+ Adicionar alvo" })

  await add.click()
  await expect(
    dialog.getByRole("button", { name: "Cintura", exact: true }),
  ).toBeVisible()
  await dialog.getByRole("button", { name: "Cintura", exact: true }).click()
  await expect(dialog.getByRole("textbox", { name: "Cintura" })).toBeVisible()

  await add.click()
  await expect(
    dialog.getByRole("button", { name: "Cintura", exact: true }),
  ).toHaveCount(0)
  await expect(
    dialog.getByRole("button", { name: "Gordura corporal" }),
  ).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Músculo" })).toBeVisible()

  await dialog.getByRole("button", { name: "Remover alvo de cintura" }).click()
  await expect(dialog.getByRole("textbox", { name: "Cintura" })).toHaveCount(0)
  await expect(
    dialog.getByRole("button", { name: "Cintura", exact: true }),
  ).toBeVisible()
})

test("a target on the wrong side of the current weight is flagged in the field without sending", async ({
  page,
}) => {
  const mock = await mockGoalApi(page)

  await page.goto("/ajustes")
  await section(page).getByRole("button", { name: "Definir meta" }).click()

  const dialog = goalDialog(page)

  await dialog.getByRole("radio", { name: "Ganhar" }).click()
  await dialog.getByLabel("Peso alvo").pressSequentially("700")
  await dialog.getByRole("button", { name: "Salvar" }).click()

  await expect(dialog.getByLabel("Peso alvo")).toHaveAttribute(
    "aria-invalid",
    "true",
  )
  await expect(dialog.getByLabel("Peso alvo")).toHaveAccessibleDescription(
    "Para ganhar peso, a meta precisa ser maior que o peso atual (80 kg).",
  )
  expect(mock.puts).toEqual([])
})

test("client validation blocks sending, and an API error shows inside the dialog", async ({
  page,
}) => {
  // The mock's start weight lets the form pass, so only the API rejects it
  const mock = await mockGoalApi(page, {
    putError:
      "Para perder peso, a meta precisa ser menor que o peso atual (80 kg).",
    startWeightKg: 90,
  })

  await page.goto("/ajustes")
  await section(page).getByRole("button", { name: "Definir meta" }).click()

  const dialog = goalDialog(page)

  await dialog.getByRole("button", { name: "Salvar" }).click()
  await expect(dialog.getByText("Informe o peso alvo.")).toBeVisible()
  expect(mock.puts).toEqual([])

  await dialog.getByLabel("Peso alvo").pressSequentially("850")
  await dialog.getByRole("button", { name: "Salvar" }).click()

  await expect(dialog.getByRole("alert")).toContainText(
    "a meta precisa ser menor",
  )
  await expect(page.locator('[data-slot="toast-region"]')).not.toContainText(
    "a meta precisa ser menor",
  )
  await expect(dialog).toBeVisible()
  expect(mock.puts).toHaveLength(1)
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

  await page.goto("/ajustes")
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
