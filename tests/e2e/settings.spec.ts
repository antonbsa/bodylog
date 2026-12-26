import {
  expect,
  type Locator,
  type Page,
  type Route,
  signedInSession,
  test,
  noEventDays,
} from "./fixtures"
import { openEntry } from "./open-entry"

const CSV_HEADER =
  "date,weight_kg,body_fat_percentage,muscle_percentage,resting_metabolism_kcal"

/** The origin the app runs on, which follows `E2E_PORT`; call after `page.goto`. */
function webOrigin(page: Page) {
  return new URL(page.url()).origin
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })
}

async function mockApi(page: Page) {
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInSession),
  )
  await page.route("**/api/auth/logout", (route) => json(route, { ok: true }))
  await page.route("**/api/tokens", (route) => json(route, { items: [] }))
  await page.route("**/api/goal", (route) => json(route, { goal: null }))
  await page.route("**/api/dashboard/weekly", (route) => {
    const week = {
      averages: { jointPain: {} },
      eventDays: noEventDays,
      isCurrentWeek: true,
      isPartialWeek: true,
      measurementCount: 0,
      weekEndDate: "2026-06-14",
      weekStartDate: "2026-06-08",
    }

    return json(route, {
      current: week,
      previous: { ...week, isCurrentWeek: false, isPartialWeek: false },
    })
  })
  await page.route("**/api/measurements?*", (route) =>
    json(route, { items: [] }),
  )
}

async function importCsv(page: Page) {
  await page.locator('input[type="file"]').setInputFiles({
    buffer: Buffer.from(
      [CSV_HEADER, "2026-06-10,72.9,14.46,43.72,1700"].join("\n"),
    ),
    mimeType: "text/csv",
    name: "measurements.csv",
  })
}

// Scoped to the toast region: other sections have their own status text.
const toast = (page: Page) =>
  page.locator('[data-slot="toast-region"]').getByRole("status")
const failure = (page: Page) => page.getByRole("alert")

test("an account in English sees Settings in English", async ({ page }) => {
  await mockApi(page)
  // Registered after mockApi, so this answer takes precedence.
  await page.route("**/api/auth/session", (route) =>
    json(route, {
      user: { ...signedInSession.user, language: "en" },
    }),
  )
  await page.goto("/settings")

  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
  await expect(page.getByRole("link", { name: /^Entry fields/ })).toBeVisible()
  await expect(page.getByRole("link", { name: /^Preferences/ })).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
})

/** Answers the session as an account in `language`, taking precedence over `mockApi`'s. */
async function mockSessionLanguage(page: Page, language: "en" | "pt-BR") {
  await page.route("**/api/auth/session", (route) =>
    json(route, { user: { ...signedInSession.user, language } }),
  )
}

test("the language row shows the account's language and the sheet saves a change at once", async ({
  page,
}) => {
  await mockApi(page)
  await mockSessionLanguage(page, "en")

  let patchBody: unknown = null

  await page.route("**/api/me", (route) => {
    patchBody = route.request().postDataJSON()

    return json(route, {
      user: { ...signedInSession.user, language: "pt-BR" },
    })
  })
  await page.goto("/settings/preferences")

  const region = page.getByRole("region", { name: "Language & units" })

  await expect(region.getByRole("button", { name: /Language/ })).toContainText(
    "English",
  )
  await region.getByRole("button", { name: /Language/ }).click()

  const option = (name: string) => page.getByRole("radio", { name })

  await expect(option("English")).toHaveAttribute("aria-checked", "true")
  await expect(option("Português (Brasil)")).toBeVisible()
  await expect(option("Español")).toBeVisible()

  await option("Português (Brasil)").click()

  await expect(
    page.getByRole("heading", { name: "Preferências" }),
  ).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR")
  expect(patchBody).toEqual({ language: "pt-BR" })
})

test("an account in pt-BR sees the language row in Portuguese", async ({
  page,
}) => {
  await mockApi(page)
  await mockSessionLanguage(page, "pt-BR")
  await page.goto("/settings/preferences")

  await expect(
    page.getByRole("heading", { name: "Preferências" }),
  ).toBeVisible()
  await expect(
    page
      .getByRole("region", { name: "Idioma e unidades" })
      .getByRole("button", { name: /Idioma/ }),
  ).toContainText("Português (Brasil)")
})

test("a failed language save reverts the language and shows the error", async ({
  page,
}) => {
  await mockApi(page)
  await mockSessionLanguage(page, "en")
  await page.route("**/api/me", (route) =>
    json(route, { code: "INTERNAL_ERROR", message: "Failed." }, 500),
  )
  await page.goto("/settings/preferences")

  await page
    .getByRole("region", { name: "Language & units" })
    .getByRole("button", { name: /Language/ })
    .click()
  await page.getByRole("radio", { name: "Español" }).click()

  await expect(failure(page)).toBeVisible()
  await expect(page.getByRole("heading", { name: "Preferences" })).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
  await expect(
    page
      .getByRole("region", { name: "Language & units" })
      .getByRole("button", { name: /Language/ }),
  ).toContainText("English")
})

test("a language save that fails after leaving Settings still reverts the language", async ({
  page,
}) => {
  await mockApi(page)
  await mockSessionLanguage(page, "en")

  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  await page.route("**/api/me", async (route) => {
    await gate

    return json(route, { code: "INTERNAL_ERROR", message: "Failed." }, 500)
  })
  await page.goto("/settings/preferences")
  await page
    .getByRole("region", { name: "Language & units" })
    .getByRole("button", { name: /Language/ })
    .click()
  await page.getByRole("radio", { name: "Español" }).click()
  await expect(page.locator("html")).toHaveAttribute("lang", "es")

  await page.locator('a[href="/history"]').click()
  await expect(page).toHaveURL(/\/history/)
  release()

  // History has its own alerts; the toast is the last one rendered.
  await expect(failure(page).last()).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
})

test("two failed language saves in a row end on the language the account has", async ({
  page,
}) => {
  await mockApi(page)
  await mockSessionLanguage(page, "en")

  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  // Counted after the response is fulfilled, so the test can wait for both failures to land.
  let failedSaves = 0

  await page.route("**/api/me", async (route) => {
    await gate
    await json(route, { code: "INTERNAL_ERROR", message: "Failed." }, 500)
    failedSaves += 1
  })
  await page.goto("/settings/preferences")

  const row = page
    .getByRole("region", { name: /Language & units|Idioma y unidades/ })
    .getByRole("button", { name: /Language|Idioma/ })

  await row.click()
  await page.getByRole("radio", { name: "Español" }).click()
  await row.click()
  await page.getByRole("radio", { name: "Português (Brasil)" }).click()
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR")

  release()

  await expect.poll(() => failedSaves).toBe(2)
  await expect(failure(page)).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
  await expect(page.getByRole("heading", { name: "Preferences" })).toBeVisible()
  await expect(row).toContainText("English")
})

const themeRow = (page: Page) => page.getByRole("button", { name: /^Tema/ })

async function chooseTheme(page: Page, name: string) {
  await themeRow(page).click()
  await page.getByRole("radio", { name }).click()
  await expect(themeRow(page)).toContainText(name)
}

test("the theme applies immediately, persists and Sistema follows the OS", async ({
  page,
}) => {
  await mockApi(page)
  await page.emulateMedia({ colorScheme: "light" })
  await page.goto("/settings/preferences")

  const html = page.locator("html")

  await expect(themeRow(page)).toContainText("Sistema")
  await expect(html).not.toHaveAttribute("data-theme", /.*/)

  await chooseTheme(page, "Escuro")
  await expect(html).toHaveAttribute("data-theme", "dark")
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "oklch(0.18 0 0)",
  )

  await page.reload()
  await expect(html).toHaveAttribute("data-theme", "dark")
  await expect(themeRow(page)).toContainText("Escuro")

  await chooseTheme(page, "Claro")
  await expect(html).toHaveAttribute("data-theme", "light")

  await chooseTheme(page, "Sistema")
  await expect(html).not.toHaveAttribute("data-theme", /.*/)
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "oklch(0.97 0 0)",
  )

  await page.emulateMedia({ colorScheme: "dark" })
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "oklch(0.18 0 0)",
  )
})

test("the theme row reflects the choice when storage is blocked", async ({
  page,
}) => {
  await mockApi(page)
  await page.addInitScript(() => {
    const blocked = () => {
      throw new Error("storage blocked")
    }

    Storage.prototype.getItem = blocked
    Storage.prototype.setItem = blocked
    Storage.prototype.removeItem = blocked
  })
  await page.goto("/settings/preferences")

  await expect(themeRow(page)).toContainText("Sistema")
  await chooseTheme(page, "Escuro")
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
})

test("the calendar week start choice changes the date picker's first column and persists", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/measurements/by-date/*", (route) =>
    json(route, { message: "Medida não encontrada." }, 404),
  )

  const firstWeekday = page.getByRole("dialog").locator("th").first()

  await openEntry(page, "2026-06-10")
  await page.getByRole("button", { name: /^Data da medida/ }).click()
  await expect(
    page.getByRole("dialog", { name: "Escolher data" }),
  ).toBeVisible()
  await expect(firstWeekday).toHaveText(/^\s*seg/i)
  await page.keyboard.press("Escape")

  await page.goto("/settings/preferences")
  const sundayStart = page.getByRole("switch", {
    name: "Calendário começa no domingo",
  })

  await expect(sundayStart).toHaveAttribute("aria-checked", "false")
  await sundayStart.click()
  await expect(sundayStart).toHaveAttribute("aria-checked", "true")

  await openEntry(page, "2026-06-10")
  await page.getByRole("button", { name: /^Data da medida/ }).click()
  await expect(
    page.getByRole("dialog", { name: "Escolher data" }),
  ).toBeVisible()
  await expect(firstWeekday).toHaveText(/^\s*dom/i)
  await page.keyboard.press("Escape")

  await page.goto("/settings/preferences")
  await expect(sundayStart).toHaveAttribute("aria-checked", "true")
})

test("the settings card has no in-flow status", async ({ page }) => {
  await mockApi(page)
  await page.goto("/settings")

  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible()
  await expect(failure(page)).toHaveCount(0)
})

test("export downloads the CSV and shows a success toast that auto-dismisses", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/export/csv", (route) =>
    route.fulfill({
      body: `${CSV_HEADER}\n2026-06-10,72.9,14.46,43.72,1700`,
      contentType: "text/csv",
      status: 200,
    }),
  )
  await page.goto("/settings/data")

  const downloadPromise = page.waitForEvent("download")

  await page.getByRole("button", { name: "Exportar CSV" }).click()

  expect((await downloadPromise).suggestedFilename()).toBe(
    "weekilo-measurements.csv",
  )
  await expect(toast(page)).toHaveText("CSV exportado")
  await expect(toast(page)).toHaveText("", { timeout: 5000 })
})

test("export shows progress text without moving the row", async ({ page }) => {
  await mockApi(page)

  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  await page.route("**/api/export/csv", async (route) => {
    await gate
    await route.fulfill({ body: CSV_HEADER, contentType: "text/csv" })
  })
  await page.goto("/settings/data")

  const button = page.getByRole("button", { name: "Exportar CSV" })

  // Scroll first: the click would otherwise scroll the row into view and move it.
  await button.scrollIntoViewIfNeeded()

  const before = await button.boundingBox()

  await button.click()

  const loading = page.getByRole("button", { name: "Exportando" })
  const spinner = loading.locator('[data-slot="spinner"]')

  await expect(loading).toBeDisabled()
  await expect(spinner).toBeVisible()
  await expect(spinner).toHaveAttribute("aria-hidden", "true")
  expect(await loading.boundingBox()).toEqual(before)
  release()
  await expect(toast(page)).toHaveText("CSV exportado")
})

test("an export failure stays until dismissed with the full text", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/export/csv", (route) =>
    json(
      route,
      {
        action: "Try again.",
        code: "INTERNAL_ERROR",
        message: "Unexpected internal error.",
        name: "InternalServerError",
        statusCode: 500,
      },
      500,
    ),
  )
  await page.goto("/settings/data")
  await page.getByRole("button", { name: "Exportar CSV" }).click()

  await expect(failure(page)).toContainText("Erro interno inesperado.")
  await expect(failure(page)).toContainText("Tente novamente.")
  await page.waitForTimeout(3500)
  await expect(failure(page)).toBeVisible()

  await failure(page).getByRole("button", { name: "Fechar" }).click()
  await expect(failure(page)).toHaveCount(0)
})

const PREVIEW = {
  counts: { created: 2, invalid: 1, noMeasurement: 1, updated: 1 },
  ignoredColumns: ["IMC"],
  invalidRows: [
    { column: "Sono", message: "Número inválido.", row: 5, value: "6-7" },
  ],
  period: { from: "2026-06-25", to: "2026-06-28" },
  updatedDates: ["2026-06-28"],
}

async function mockPreview(page: Page, preview: unknown = PREVIEW) {
  await page.route("**/api/import/csv/preview", (route) => json(route, preview))
}

const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "Importar CSV" })

test("the info button beside Importar CSV explains the file format", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/settings/data")

  const help = page.getByRole("dialog", { name: "Formato do CSV" })

  await expect(page.getByText("Colunas obrigatórias")).toBeHidden()
  await page.getByRole("button", { name: "Formato do CSV" }).click()
  await expect(help).toContainText(
    "Colunas obrigatórias: Data e Peso. Datas em DD/MM/AAAA ou AAAA-MM-DD.",
  )
  await expect(help).toContainText("Colunas desconhecidas, como IMC")
  await help.getByRole("button", { name: "Fechar" }).click()
  await expect(help).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: "Formato do CSV" }),
  ).toBeFocused()
})

test("choosing a file shows the preview and writes nothing until confirmed", async ({
  page,
}) => {
  await mockApi(page)
  await mockPreview(page)

  let imports = 0

  await page.route("**/api/import/csv", (route) => {
    imports += 1

    return json(route, { created: 2, skippedInvalid: 1, updated: 1 })
  })
  await page.goto("/settings/data")
  await importCsv(page)

  await expect(dialog(page)).toContainText("Período: 25/06/2026 a 28/06/2026")
  await expect(dialog(page)).toContainText("Colunas ignoradas: IMC")
  await expect(
    dialog(page).getByRole("button", { name: "Sono: número inválido 1 linha" }),
  ).toBeVisible()
  await expect(
    dialog(page).getByRole("button", {
      name: "Datas que serão atualizadas 1 data",
    }),
  ).toBeVisible()
  expect(imports).toBe(0)

  await dialog(page)
    .getByRole("button", { name: "Pular inválidas e importar" })
    .click()

  await expect(toast(page)).toHaveText(
    "3 medidas importadas (2 novas, 1 atualizada) · 1 inválida pulada",
  )
  await expect(dialog(page)).toHaveCount(0)
  expect(imports).toBe(1)
})

test("each preview group opens its full list in a sheet", async ({ page }) => {
  await mockApi(page)
  await mockPreview(page, {
    ...PREVIEW,
    counts: { created: 2, invalid: 40, noMeasurement: 0, updated: 0 },
    invalidRows: Array.from({ length: 40 }, (_, index) => ({
      column: "Data",
      message: "Data inválida. Use DD/MM/AAAA ou AAAA-MM-DD.",
      row: index + 2,
      value: `${index + 1}/05`,
    })),
    updatedDates: [],
  })
  await page.goto("/settings/data")
  await importCsv(page)

  const group = dialog(page).getByRole("button", {
    name: /^Data .* 40 linhas$/,
  })

  await expect(group.locator("svg")).toHaveAttribute("width", "20")

  await expect(dialog(page).getByText("Linha 2", { exact: true })).toHaveCount(
    0,
  )
  await group.click()

  const sheet = page.getByRole("dialog", { name: "Data inválida" })

  await expect(sheet).toContainText("Use DD/MM/AAAA ou AAAA-MM-DD.")
  await expect(sheet.getByRole("listitem")).toHaveCount(40)
  await expect(sheet.getByRole("listitem").last()).toHaveText("Linha 4140/05")
  await sheet.getByRole("button", { name: "Fechar" }).click()
  await expect(sheet).toHaveCount(0)
  await expect(dialog(page)).toBeVisible()
  await expect(group).toBeFocused()
})

test("cancelling the preview leaves the data unchanged", async ({ page }) => {
  await mockApi(page)
  await mockPreview(page)

  let imports = 0

  await page.route("**/api/import/csv", (route) => {
    imports += 1

    return json(route, { created: 0, skippedInvalid: 0, updated: 0 })
  })
  await page.goto("/settings/data")
  await importCsv(page)
  await dialog(page).getByRole("button", { name: "Cancelar" }).click()

  await expect(dialog(page)).toHaveCount(0)
  expect(imports).toBe(0)
})

test("a file without invalid rows offers Confirmar", async ({ page }) => {
  await mockApi(page)
  await mockPreview(page, {
    ...PREVIEW,
    counts: { created: 1, invalid: 0, noMeasurement: 0, updated: 0 },
    invalidRows: [],
    updatedDates: [],
  })
  await page.goto("/settings/data")
  await importCsv(page)

  await expect(
    dialog(page).getByRole("button", { name: "Confirmar" }),
  ).toBeVisible()
})

test("the write action is hidden when no row would be written", async ({
  page,
}) => {
  await mockApi(page)
  await mockPreview(page, {
    ...PREVIEW,
    counts: { created: 0, invalid: 1, noMeasurement: 0, updated: 0 },
    period: null,
    updatedDates: [],
  })
  await page.goto("/settings/data")
  await importCsv(page)

  await expect(
    dialog(page).getByRole("button", { name: "Cancelar" }),
  ).toBeVisible()
  await expect(
    dialog(page).getByRole("button", { name: /importar|Confirmar/ }),
  ).toHaveCount(0)
})

test("a file-level error shows a persistent toast and no dialog", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/import/csv/preview", (route) =>
    json(
      route,
      {
        action: "Add the column.",
        code: "CSV_MISSING_COLUMN",
        message: "A required column is missing.",
        name: "ValidationError",
        params: { alternative: "weight_kg", column: "Peso" },
        statusCode: 400,
      },
      400,
    ),
  )
  await page.goto("/settings/data")
  await importCsv(page)

  await expect(failure(page)).toContainText(
    'A coluna obrigatória "Peso" não foi encontrada.',
  )
  await expect(dialog(page)).toHaveCount(0)
  await page.waitForTimeout(3500)
  await expect(failure(page)).toBeVisible()
  await expect(page.getByRole("button", { name: "Importar CSV" })).toBeEnabled()
})

test("logout asks for confirmation and returns to the login screen", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/settings")
  await page.getByRole("button", { name: "Sair" }).click()

  const dialog = page.getByRole("alertdialog", { name: "Sair do Weekilo" })

  await expect(dialog).toContainText("Deseja encerrar a sessão atual?")
  await dialog.getByRole("button", { name: "Sair", exact: true }).click()

  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
})

async function openDeleteAccountDialog(page: Page) {
  await page.goto("/settings")
  await page.getByRole("link", { name: "Excluir conta" }).click()
  await expect(
    page.getByRole("heading", { name: "Excluir conta" }),
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: /^Exportar CSV/ }),
  ).toContainText("exporte-as em CSV antes")
  await page.getByRole("button", { name: "Excluir conta" }).click()

  return page.getByRole("alertdialog", { name: "Excluir sua conta?" })
}

test("deleting the account asks for confirmation, then returns to the login screen", async ({
  page,
}) => {
  const methods: string[] = []

  await mockApi(page)
  await page.route("**/api/me", (route) => {
    methods.push(route.request().method())

    return json(route, { ok: true })
  })

  const dialog = await openDeleteAccountDialog(page)

  await dialog.getByRole("button", { name: "Cancelar" }).click()
  await expect(dialog).toHaveCount(0)
  expect(methods).not.toContain("DELETE")

  await page.getByRole("button", { name: "Excluir conta" }).click()
  await dialog.getByRole("button", { name: "Excluir conta" }).click()

  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
  await expect(toast(page)).toHaveText("Conta excluída")
  await expect(page).toHaveURL("/")
  expect(methods.filter((method) => method === "DELETE")).toHaveLength(1)
})

test("a failed account deletion keeps the user signed in and says why", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/me", (route) =>
    json(route, { message: "Unavailable" }, 503),
  )

  const dialog = await openDeleteAccountDialog(page)

  await dialog.getByRole("button", { name: "Excluir conta" }).click()

  await expect(failure(page)).toContainText("Não foi possível excluir a conta.")
  await expect(dialog).toHaveCount(0)
  await expect(
    page.getByRole("heading", { name: "Excluir conta" }),
  ).toBeVisible()
})

test("the delete account screen exports the CSV in place and holds the deletion until it finishes", async ({
  page,
}) => {
  await mockApi(page)

  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  await page.route("**/api/export/csv", async (route) => {
    await gate
    await route.fulfill({ body: CSV_HEADER, contentType: "text/csv" })
  })
  await page.goto("/settings/delete-account")

  const deleteButton = page.getByRole("button", { name: "Excluir conta" })
  const downloadPromise = page.waitForEvent("download")

  await expect(deleteButton).toBeEnabled()
  await page.getByRole("button", { name: /^Exportar CSV/ }).click()
  await expect(page.getByRole("button", { name: /^Exportando/ })).toBeDisabled()
  await expect(deleteButton).toBeDisabled()
  release()

  expect((await downloadPromise).suggestedFilename()).toBe(
    "weekilo-measurements.csv",
  )
  await expect(toast(page)).toHaveText("CSV exportado")
  await expect(deleteButton).toBeEnabled()
  await expect(page).toHaveURL("/settings/delete-account")
})

test("the account can't be deleted offline", async ({ context, page }) => {
  await mockApi(page)
  await page.goto("/settings/delete-account")

  const button = page.getByRole("button", { name: "Excluir conta" })

  await expect(button).toBeEnabled()
  await context.setOffline(true)
  await expect(button).toBeDisabled()
})

test("a dialog stacks full-width actions, the safe one first, at least 44px tall", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/settings")
  await page.getByRole("button", { name: "Sair" }).click()

  const dialog = page.getByRole("alertdialog", { name: "Sair do Weekilo" })
  const cancel = dialog.getByRole("button", { name: "Cancelar" })
  const confirm = dialog.getByRole("button", { name: "Sair", exact: true })

  await expect(confirm).toBeVisible()
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  )

  const cancelBox = await cancel.boundingBox()
  const confirmBox = await confirm.boundingBox()
  const dialogBox = await dialog.boundingBox()

  expect(cancelBox?.height).toBeGreaterThanOrEqual(44)
  expect(confirmBox?.height).toBeGreaterThanOrEqual(44)
  expect(cancelBox?.width).toBe(confirmBox?.width)
  expect(cancelBox?.y).toBeLessThan(confirmBox?.y ?? 0)
  expect(cancelBox?.width).toBeGreaterThan((dialogBox?.width ?? 0) / 2)
})

test("every Settings row and copy button is at least 44px tall", async ({
  page,
}) => {
  await mockApi(page)

  const expectTall = async (target: Locator) => {
    await expect(target).toBeVisible()
    expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44)
  }

  await page.goto("/settings")
  await expectTall(page.getByRole("button", { name: /^Meta/ }))
  await expectTall(page.getByRole("button", { name: "Sair" }))

  for (const name of [/^Água/, /^Preferências/, "Importar e exportar"]) {
    await expectTall(page.getByRole("link", { name }))
  }

  for (const [path, names] of [
    ["/settings/preferences", [/^Altura/, /^Tema/]],
    [
      "/settings/data",
      ["Exportar CSV", "Importar CSV", "Formato do CSV", /^Copiar instruções/],
    ],
    ["/settings/ai-agents", ["Copiar URL", "Criar token", "Como conectar"]],
  ] as const) {
    await page.goto(path)

    for (const name of names) {
      await expectTall(page.getByRole("button", { name }).first())
    }
  }

  for (const [path, name] of [
    ["/settings/preferences", /^Calendário começa/],
    ["/settings/reminders", /^Lembrar de registrar/],
  ] as const) {
    await page.goto(path)
    await expectTall(page.getByRole("switch", { name }).locator("xpath=.."))
  }
})

async function openSlowLogoutDialog(page: Page) {
  await mockApi(page)

  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  await page.route("**/api/auth/logout", async (route) => {
    await gate
    await json(route, { ok: true })
  })
  await page.goto("/settings")
  await page.getByRole("button", { name: "Sair" }).click()

  const dialog = page.getByRole("alertdialog", { name: "Sair do Weekilo" })
  const confirm = dialog.getByRole("button", { name: "Sair", exact: true })
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  )

  const labelWidth = (
    await confirm.locator('[data-slot="busy-label"]').boundingBox()
  )?.width

  await confirm.click()

  return {
    confirm: dialog.getByRole("button", { name: "Saindo" }),
    labelWidth,
    release,
  }
}

test("a confirming dialog button shows a hidden spinner before the busy text", async ({
  page,
}) => {
  const { confirm, labelWidth, release } = await openSlowLogoutDialog(page)
  const spinner = confirm.locator('[data-slot="spinner"]')

  await expect(confirm).toBeDisabled()
  await expect(spinner).toBeVisible()
  await expect(spinner).toHaveAttribute("aria-hidden", "true")
  expect(
    (await confirm.locator('[data-slot="busy-label"]').boundingBox())?.width,
  ).toBe(labelWidth)
  release()
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
})

test("the busy spinner is static with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })

  const { confirm, release } = await openSlowLogoutDialog(page)
  const leaf = confirm.locator('[data-slot="spinner"]')

  await expect(leaf).toBeAttached()
  await expect(leaf).toHaveCSS("animation-name", "none")
  release()
})

test("a toast sits above the tab bar without shifting the layout", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/export/csv", (route) =>
    route.fulfill({ body: CSV_HEADER, contentType: "text/csv" }),
  )
  await page.goto("/settings/data")

  const exportButton = page.getByRole("button", { name: "Exportar CSV" })

  // Scroll first: the click would otherwise scroll the page and move the title.
  await exportButton.scrollIntoViewIfNeeded()

  const title = page.getByRole("heading", { name: "Importar e exportar" })
  const titleBox = await title.boundingBox()

  await exportButton.click()

  const pill = toast(page).locator('[data-slot="toast"]')

  await expect(pill).toBeVisible()
  expect(await title.boundingBox()).toEqual(titleBox)

  const pillBox = await pill.boundingBox()
  const barBox = await page.locator('[data-slot="tab-bar"]').boundingBox()

  expect(pillBox && barBox && pillBox.y + pillBox.height <= barBox.y).toBe(true)
})

async function mockProfile(
  page: Page,
  user: Partial<typeof signedInSession.user>,
) {
  const sessionUser = { ...signedInSession.user, ...user }
  const updates: unknown[] = []

  await page.route("**/api/auth/session", (route) =>
    json(route, { user: sessionUser }),
  )
  await page.route("**/api/me", (route) => {
    const update = route.request().postDataJSON() as Record<string, unknown>

    updates.push(update)
    Object.assign(sessionUser, update)

    return json(route, { user: sessionUser })
  })

  return updates
}

const heightRow = (page: Page) => page.getByRole("button", { name: /^Altura/ })
const heightDialog = (page: Page) =>
  page.getByRole("dialog", { name: "Altura" })

test("a missing height is flagged, and saving one updates the row", async ({
  page,
}) => {
  await mockApi(page)
  const updates = await mockProfile(page, { heightCm: null })

  await page.goto("/settings/preferences")
  await expect(heightRow(page)).toContainText("Não informada")
  await expect(heightRow(page)).toContainText(
    "Informe sua altura para calcular o IMC.",
  )

  await heightRow(page).click()
  await heightDialog(page).getByLabel("Altura").pressSequentially("172")
  await heightDialog(page).getByRole("button", { name: "Salvar" }).click()

  await expect(heightDialog(page)).toBeHidden()
  await expect(toast(page)).toHaveText("Altura salva")
  await expect(heightRow(page)).toContainText("172 cm")
  await expect(heightRow(page)).not.toContainText("Informe sua altura")
  expect(updates).toEqual([{ heightCm: 172 }])
})

test("an out-of-range height shows the limits and sends nothing", async ({
  page,
}) => {
  await mockApi(page)
  const updates = await mockProfile(page, { heightCm: 180 })

  await page.goto("/settings/preferences")
  await expect(heightRow(page)).toContainText("180 cm")
  await heightRow(page).click()

  const field = heightDialog(page).getByLabel("Altura")

  await expect(field).toHaveValue("180")
  await field.press("Backspace")
  await field.press("Backspace")
  await heightDialog(page).getByRole("button", { name: "Salvar" }).click()

  await expect(heightDialog(page)).toContainText(
    "Use um valor entre 50 e 250 cm.",
  )
  await heightDialog(page).getByRole("button", { name: "Cancelar" }).click()
  await expect(heightRow(page)).toContainText("180 cm")
  expect(updates).toEqual([])
})

test("a height that fails to save shows the error in the dialog, which stays open", async ({
  page,
}) => {
  await mockApi(page)
  await mockProfile(page, { heightCm: 180 })
  await page.route("**/api/me", (route) => json(route, {}, 500))
  await page.goto("/settings/preferences")
  await heightRow(page).click()
  await heightDialog(page).getByRole("button", { name: "Salvar" }).click()

  await expect(heightDialog(page).getByRole("alert")).toContainText(
    "Não foi possível salvar o perfil.",
  )
  await expect(toast(page)).toHaveCount(0)
})

test("app start sends the device zone when it differs from the stored one", async ({
  page,
}) => {
  await mockApi(page)
  const updates = await mockProfile(page, { timeZone: "Pacific/Kiritimati" })
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone

  await page.goto("/settings/preferences")

  // The app renders a screen only after the sync settles.
  await expect(heightRow(page)).toBeVisible()
  expect(updates).toEqual([{ timeZone: deviceZone }])
})

test("Copiar instruções para agente copies the prompt with the origin's format page URL", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await mockApi(page)
  await page.goto("/settings/data")

  await page
    .getByRole("button", { name: /^Copiar instruções para agente/ })
    .click()

  await expect(toast(page)).toHaveText("Instruções copiadas")
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `I want to import my measurement history into Weekilo. Follow the instructions at ${webOrigin(page)}/import-format.md to convert the spreadsheet I'm about to send you into a CSV file. Extract only the data the format describes and don't invent values. Don't ask me anything during the conversion: whatever doesn't fit is left out. Give me back the file so I can import it in Settings, along with the list of what was ignored.`,
  )
})

test("a failed copy of the agent instructions shows an error toast", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("denied")) },
    })
  })
  await mockApi(page)
  await page.goto("/settings/data")

  await page
    .getByRole("button", { name: /^Copiar instruções para agente/ })
    .click()

  await expect(failure(page)).toHaveText(
    "Não foi possível copiar as instruções",
  )
})

const aiAgentsSection = (page: Page) =>
  page.getByRole("region", { name: "Agentes de IA" })

const ACTIVE_GOAL = {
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
}

test("the Settings rows show what is set", async ({ page }) => {
  await mockApi(page)
  await mockProfile(page, {
    heightCm: 180,
    waterEnabled: true,
    waterTargetMl: 2600,
  })
  await page.route("**/api/goal", (route) => json(route, { goal: ACTIVE_GOAL }))
  await page.route("**/api/tokens", (route) =>
    json(route, {
      items: [
        {
          createdAt: "2026-06-01T12:00:00.000Z",
          id: "t1",
          lastFour: "abcd",
          lastUsedAt: null,
          name: "Claude",
        },
      ],
    }),
  )
  await page.goto("/settings")

  await expect(page.getByRole("button", { name: /^Meta/ })).toContainText(
    "Perder · 72,0 kg",
  )
  await expect(page.getByRole("link", { name: /^Água/ })).toContainText(
    "2.600 ml",
  )
  await expect(page.getByRole("link", { name: /^Preferências/ })).toContainText(
    "Altura, idioma, unidades e tema",
  )
  await expect(
    page.getByRole("link", { name: /^Agentes de IA/ }),
  ).toContainText("1 token")
})

test("the Settings rows say what is off or missing", async ({ page }) => {
  await mockApi(page)
  // The stored target stays out of sight while Water is off.
  await mockProfile(page, {
    heightCm: null,
    waterEnabled: false,
    waterTargetMl: 2600,
  })
  await page.goto("/settings")

  await expect(page.getByRole("button", { name: /^Meta/ })).toContainText(
    "Definir",
  )
  await expect(page.getByRole("link", { name: /^Água/ })).toHaveText(
    "ÁguaDesativada",
  )
  await expect(page.getByRole("link", { name: /^Lembretes/ })).toContainText(
    "Desativados",
  )
  await expect(page.getByRole("link", { name: /^Preferências/ })).toContainText(
    "Informe sua altura para calcular o IMC.",
  )
  await expect(page.getByRole("link", { name: /^Agentes de IA/ })).toHaveText(
    "Agentes de IA",
  )
})

for (const [name, path] of [
  ["Água", "/settings/water"],
  ["Lembretes", "/settings/reminders"],
  ["Preferências", "/settings/preferences"],
  ["Importar e exportar", "/settings/data"],
  ["Agentes de IA", "/settings/ai-agents"],
] as const) {
  test(`${name} opens its screen, and Voltar returns to Settings`, async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto("/settings")
    await page.getByRole("link", { name: new RegExp(`^${name}`) }).click()

    await expect(page).toHaveURL(path)
    await expect(page.getByRole("heading", { level: 1, name })).toBeFocused()

    await page.getByRole("link", { name: "Voltar" }).click()
    await expect(page).toHaveURL("/settings")
  })
}

test("Voltar on the containers screen returns to Água", async ({ page }) => {
  await mockApi(page)
  await mockProfile(page, { waterEnabled: true })
  await page.route("**/api/water/containers", (route) =>
    json(route, { items: [] }),
  )
  await page.goto("/settings/water/containers")
  await page.getByRole("link", { name: "Voltar" }).click()

  await expect(page).toHaveURL("/settings/water")
})

test("Agentes de IA shows the MCP URL and copies it", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await mockApi(page)
  await page.goto("/settings/ai-agents")

  const section = aiAgentsSection(page)

  const mcpUrl = `${webOrigin(page)}/mcp`

  await expect(section.getByLabel("URL do servidor MCP")).toHaveValue(mcpUrl)

  await section.getByRole("button", { name: "Copiar URL" }).click()

  await expect(toast(page)).toHaveText("URL copiada.")
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(mcpUrl)
  // The confirmation is a toast, so the section keeps no reserved status line.
  await expect(section.getByRole("status")).toHaveCount(0)
})

test("a failed copy of the MCP URL shows an error toast", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("denied")) },
    })
  })
  await mockApi(page)
  await page.goto("/settings/ai-agents")

  const section = aiAgentsSection(page)

  await section.getByRole("button", { name: "Copiar URL" }).click()

  await expect(failure(page)).toHaveText(
    "Não foi possível copiar. Selecione a URL e copie.",
  )
})

test("Como conectar shows the steps per client and copies the Claude Code command", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await mockApi(page)
  await page.goto("/settings/ai-agents")
  await aiAgentsSection(page)
    .getByRole("button", { name: "Como conectar" })
    .click()

  const guide = page.getByRole("dialog", { name: "Como conectar" })
  const mcpUrl = `${webOrigin(page)}/mcp`
  const command = `claude mcp add --transport http weekilo ${mcpUrl} --header "Authorization: Bearer <token>"`

  await expect(guide.getByRole("radio", { name: "Claude.ai" })).toHaveAttribute(
    "aria-checked",
    "true",
  )
  await expect(guide).toContainText(`Em URL, use ${mcpUrl}.`)
  await expect(guide).toContainText("Team e Enterprise")

  await guide.getByRole("radio", { name: "Claude Code" }).click()
  await expect(guide).toContainText(command)
  await guide.getByRole("button", { name: "Copiar comando" }).click()
  await expect(guide.getByRole("status")).toHaveText("Comando copiado.")
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    command,
  )

  await guide.getByRole("button", { name: "Fechar" }).click()
  await expect(guide).toHaveCount(0)
  await expect(
    aiAgentsSection(page).getByRole("button", { name: "Como conectar" }),
  ).toBeFocused()
})

test("switching clients in Como conectar clears a failed command copy", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("denied")) },
    })
  })
  await mockApi(page)
  await page.goto("/settings/ai-agents")
  await aiAgentsSection(page)
    .getByRole("button", { name: "Como conectar" })
    .click()

  const guide = page.getByRole("dialog", { name: "Como conectar" })

  await guide.getByRole("radio", { name: "Claude Code" }).click()
  await guide.getByRole("button", { name: "Copiar comando" }).click()
  await expect(guide.getByRole("status")).toHaveText(
    "Não foi possível copiar. Selecione o comando e copie.",
  )

  await guide.getByRole("radio", { name: "Claude.ai" }).click()
  await guide.getByRole("radio", { name: "Claude Code" }).click()
  await expect(guide.getByRole("status")).toBeEmpty()
})

const fieldSwitch = (page: Page, name: string) =>
  page
    .getByRole("region", { name: "Campos do registro" })
    .getByRole("switch", { name })

test("Settings shows one row with the enabled count that opens the field switches", async ({
  page,
}) => {
  await mockApi(page)
  await mockProfile(page, { measurementFields: ["bodyFatPercentage", "notes"] })
  await page.goto("/settings")

  const row = page.getByRole("link", { name: /^Campos do registro/ })

  await expect(page.getByRole("switch", { name: "Gordura" })).toHaveCount(0)
  await expect(row).toContainText("2 de 12")

  await row.click()

  await expect(page).toHaveURL(/\/settings\/fields$/)
  await expect(
    page.getByRole("heading", { level: 1, name: "Campos do registro" }),
  ).toBeVisible()
  await expect(fieldSwitch(page, "Gordura")).toBeChecked()
})

test("the field screen has four groups and the Settings tab stays current", async ({
  page,
}) => {
  await mockApi(page)
  await mockProfile(page, {})
  await page.goto("/settings/fields")

  const region = page.getByRole("region", { name: "Campos do registro" })

  await expect(region.getByRole("heading")).toHaveText([
    "Balança",
    "Como você está",
    "Contexto",
    "Outros",
  ])
  await expect(
    page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Ajustes" }),
  ).toHaveAttribute("aria-current", "page")
})

test("the field screen and other tabs open at the top after Settings was scrolled", async ({
  page,
}) => {
  await page.setViewportSize({ height: 500, width: 390 })
  await mockApi(page)
  await page.goto("/settings")

  const link = page.getByRole("link", { name: /^Campos do registro/ })
  const main = page.getByRole("main")
  const scrollTop = () => main.evaluate((element) => element.scrollTop)

  await expect(link).toBeVisible()
  await main.evaluate((element) => element.scrollTo(0, 40))
  expect(await scrollTop()).toBe(40)
  await link.click()

  await expect(page).toHaveURL("/settings/fields")
  await expect(
    page.getByRole("heading", { level: 1, name: "Campos do registro" }),
  ).toBeInViewport()
  expect(await scrollTop()).toBe(0)

  await main.evaluate((element) => element.scrollTo(0, 200))
  expect(await scrollTop()).toBeGreaterThan(0)
  await page.getByRole("link", { name: "Tendências" }).click()

  await expect(page).toHaveURL("/trends")
  // The URL changes before React renders the new screen, so the old scroll is still there for a moment.
  await expect.poll(scrollTop).toBe(0)
})

const settingsScrollTop = (page: Page) =>
  page.getByRole("main").evaluate((element) => element.scrollTop)

/** Opens Settings on a short phone, scrolled a little so its first rows stay in view; returns the position. */
async function openScrolledSettings(page: Page) {
  await page.setViewportSize({ height: 500, width: 390 })
  await page.goto("/settings")
  await expect(page.getByRole("button", { name: "Sair" })).toBeVisible()
  await page.getByRole("main").evaluate((element) => element.scrollTo(0, 40))
  expect(await settingsScrollTop(page)).toBe(40)

  return 40
}

test("coming back from the field screen restores the Settings position", async ({
  page,
}) => {
  await mockApi(page)

  const link = page.getByRole("link", { name: /^Campos do registro/ })
  const position = await openScrolledSettings(page)

  await link.click()
  // Scrolling before the route changes would be recorded as the Settings position.
  await expect(page).toHaveURL("/settings/fields")
  await page.getByRole("main").evaluate((element) => element.scrollTo(0, 50))
  await page.getByRole("link", { name: "Voltar" }).click()
  await expect(page).toHaveURL("/settings")
  await expect.poll(() => settingsScrollTop(page)).toBe(position)

  // The iOS edge swipe goes back through browser history instead of the link.
  await link.click()
  await expect(page).toHaveURL("/settings/fields")
  await page.goBack()
  await expect(page).toHaveURL("/settings")
  await expect.poll(() => settingsScrollTop(page)).toBe(position)
})

test("coming back from the goal page restores the Settings position", async ({
  page,
}) => {
  await mockApi(page)
  // Registered after mockApi, so this answer takes precedence.
  await page.route("**/api/goal", (route) =>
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

  const button = page.getByRole("button", { name: /^Meta/ })
  const position = await openScrolledSettings(page)

  await button.click()
  await expect(page).toHaveURL("/meta")
  await page.getByRole("button", { name: "Cancelar" }).click()
  await expect(page).toHaveURL("/settings")
  await expect.poll(() => settingsScrollTop(page)).toBe(position)
})

test("canceling Entry opened from Settings restores the Settings position", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/measurements/by-date/*", (route) =>
    json(route, { item: null, previous: null }),
  )

  const position = await openScrolledSettings(page)

  await page.getByRole("link", { name: "Registrar medida" }).click()
  await expect(page).toHaveURL(/\/entry/)
  await page.getByRole("button", { name: "Cancelar" }).click()
  await expect(page).toHaveURL("/settings")
  await expect.poll(() => settingsScrollTop(page)).toBe(position)
})

test("Settings opens at the top after visiting another tab", async ({
  page,
}) => {
  await mockApi(page)
  await openScrolledSettings(page)
  await page.getByRole("link", { name: "Tendências" }).click()
  await expect(page).toHaveURL("/trends")
  await page.getByRole("link", { name: "Ajustes" }).click()

  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeInViewport()
  expect(await settingsScrollTop(page)).toBe(0)
})

test("Voltar on the field screen returns to Settings with the updated count", async ({
  page,
}) => {
  await mockApi(page)
  await mockProfile(page, { measurementFields: ["bodyFatPercentage"] })
  await page.goto("/settings/fields")
  await fieldSwitch(page, "Cintura").click()
  await expect(fieldSwitch(page, "Cintura")).toBeChecked()
  await page.getByRole("link", { name: "Voltar" }).click()

  await expect(page).toHaveURL(/\/settings$/)
  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible()
  await expect(
    page.getByRole("link", { name: /^Campos do registro/ }),
  ).toContainText("2 de 12")
})

test("Campos do registro shows a switch per optional field and none for Peso", async ({
  page,
}) => {
  await mockApi(page)
  await mockProfile(page, { measurementFields: ["bodyFatPercentage", "notes"] })
  await page.goto("/settings/fields")

  const region = page.getByRole("region", { name: "Campos do registro" })

  await expect(region.getByRole("switch")).toHaveCount(12)
  await expect(region.getByText("Peso")).toBeVisible()
  await expect(region.getByRole("switch", { name: "Peso" })).toHaveCount(0)
  await expect(fieldSwitch(page, "Gordura")).toBeChecked()
  await expect(fieldSwitch(page, "Notas")).toBeChecked()
  await expect(fieldSwitch(page, "Músculo")).not.toBeChecked()
  await expect(fieldSwitch(page, "Cintura")).not.toBeChecked()
})

test("the body-state fields are off for a default account, in their groups", async ({
  page,
}) => {
  await mockApi(page)
  await mockProfile(page, {})
  await page.goto("/settings/fields")

  const region = page.getByRole("region", { name: "Campos do registro" })
  const text = await region.innerText()

  for (const name of [
    "Energia",
    "Álcool",
    "Dor articular",
    "Pesagem fora do padrão",
    "Doente / com sintomas",
  ]) {
    await expect(fieldSwitch(page, name)).not.toBeChecked()
  }
  await expect(fieldSwitch(page, "Disposição")).toBeChecked()
  // Como você está lists the two scales after Disposição, and Dor articular, then Contexto, then Outros.
  const order = [
    "Disposição",
    "Energia",
    "Álcool",
    "Dor articular",
    "Contexto",
    "Pesagem fora do padrão",
    "Doente / com sintomas",
    "Outros",
    "Cintura",
    "Notas",
  ].map((label) => text.lastIndexOf(label))

  expect(order).toEqual([...order].sort((a, b) => a - b))
  expect(order.every((index) => index >= 0)).toBe(true)
})

test("turning a body-state field on sends the list in canonical order", async ({
  page,
}) => {
  await mockApi(page)

  const updates = await mockProfile(page, {})

  await page.goto("/settings/fields")
  await fieldSwitch(page, "Doente / com sintomas").click()
  await fieldSwitch(page, "Energia").click()

  await expect(fieldSwitch(page, "Energia")).toBeChecked()
  expect(updates.at(-1)).toEqual({
    measurementFields: [
      "bodyFatPercentage",
      "musclePercentage",
      "restingMetabolismKcal",
      "waistCm",
      "sleepHours",
      "disposition",
      "energy",
      "sick",
      "notes",
    ],
  })
})

test("turning a field off sends the remaining list and keeps it off", async ({
  page,
}) => {
  await mockApi(page)

  const updates = await mockProfile(page, {})

  await page.goto("/settings/fields")
  await expect(fieldSwitch(page, "Gordura")).toBeChecked()
  await fieldSwitch(page, "Gordura").click()

  await expect(fieldSwitch(page, "Gordura")).not.toBeChecked()
  await expect(failure(page)).toHaveCount(0)
  expect(updates).toEqual([
    {
      measurementFields: [
        "musclePercentage",
        "restingMetabolismKcal",
        "waistCm",
        "sleepHours",
        "disposition",
        "notes",
      ],
    },
  ])

  await fieldSwitch(page, "Gordura").click()
  await expect(fieldSwitch(page, "Gordura")).toBeChecked()
})

test("a failed save reverts the switch and shows the error", async ({
  page,
}) => {
  await mockApi(page)
  await mockProfile(page, {})
  await page.route("**/api/me", (route) =>
    json(
      route,
      {
        action: "Try again.",
        code: "INTERNAL_ERROR",
        message: "Unexpected internal error.",
        name: "InternalServerError",
        statusCode: 500,
      },
      500,
    ),
  )
  await page.goto("/settings/fields")
  await fieldSwitch(page, "Cintura").click()

  await expect(failure(page)).toContainText("Erro interno inesperado.")
  await expect(fieldSwitch(page, "Cintura")).toBeChecked()
})

test("a save that never answers times out, reverts and lets the next toggle save", async ({
  page,
}) => {
  await mockApi(page)

  const updates = await mockProfile(page, {})
  let held = 0

  // The first PATCH never answers; later ones reach the profile mock.
  await page.route("**/api/me", async (route) => {
    if (held++ === 0) {
      return
    }

    await route.fallback()
  })
  await page.clock.install()
  await page.goto("/settings/fields")

  await fieldSwitch(page, "Gordura").click()
  await expect(fieldSwitch(page, "Gordura")).not.toBeChecked()
  await expect.poll(() => held).toBe(1)

  await page.clock.runFor(15_000)
  await expect(failure(page)).toContainText("Não foi possível concluir a ação.")
  await expect(fieldSwitch(page, "Gordura")).toBeChecked()

  await fieldSwitch(page, "Cintura").click()
  await expect.poll(() => updates.length).toBe(1)
  await expect(fieldSwitch(page, "Cintura")).not.toBeChecked()
  expect(updates[0]).toEqual({
    measurementFields: [
      "bodyFatPercentage",
      "musclePercentage",
      "restingMetabolismKcal",
      "sleepHours",
      "disposition",
      "notes",
    ],
  })
})

test("rapid toggles keep every change and the last save carries them all", async ({
  page,
}) => {
  await mockApi(page)

  const updates = await mockProfile(page, {})
  const releases: Array<() => void> = []

  // Holds each PATCH until released, then lets the profile mock answer it.
  await page.route("**/api/me", async (route) => {
    await new Promise<void>((resolve) => releases.push(resolve))
    await route.fallback()
  })
  await page.goto("/settings/fields")
  await expect(fieldSwitch(page, "Gordura")).toBeChecked()

  await fieldSwitch(page, "Gordura").click()
  await fieldSwitch(page, "Cintura").click()
  await expect(fieldSwitch(page, "Gordura")).not.toBeChecked()
  await expect(fieldSwitch(page, "Cintura")).not.toBeChecked()

  // Saves run in order, so the second request only leaves once the first is answered.
  await expect.poll(() => releases.length).toBe(1)
  releases[0]()
  await expect.poll(() => releases.length).toBe(2)
  await expect(fieldSwitch(page, "Gordura")).not.toBeChecked()
  await expect(fieldSwitch(page, "Cintura")).not.toBeChecked()
  releases[1]()

  await expect.poll(() => updates.length).toBe(2)
  await expect(fieldSwitch(page, "Gordura")).not.toBeChecked()
  await expect(fieldSwitch(page, "Cintura")).not.toBeChecked()
  expect(updates.at(-1)).toEqual({
    measurementFields: [
      "musclePercentage",
      "restingMetabolismKcal",
      "sleepHours",
      "disposition",
      "notes",
    ],
  })
})

const saveFailure = {
  action: "Try again.",
  code: "INTERNAL_ERROR",
  message: "Unexpected internal error.",
  name: "InternalServerError",
  statusCode: 500,
}

test("a failed toggle reverts only the switch and keeps a height saved meanwhile", async ({
  page,
}) => {
  await mockApi(page)
  await mockProfile(page, { heightCm: 180 })
  await page.route("**/api/me", (route) =>
    "measurementFields" in (route.request().postDataJSON() as object)
      ? json(route, saveFailure, 500)
      : route.fallback(),
  )
  await page.goto("/settings/preferences")

  await heightRow(page).click()

  const field = heightDialog(page).getByLabel("Altura")

  await clearHeight(field)
  await field.pressSequentially("172")
  await heightDialog(page).getByRole("button", { name: "Salvar" }).click()
  await expect(heightRow(page)).toContainText("172 cm")

  await page.getByRole("link", { name: "Voltar" }).click()
  await page.getByRole("link", { name: /^Campos do registro/ }).click()
  await fieldSwitch(page, "Cintura").click()

  await expect(failure(page)).toContainText("Erro interno inesperado.")
  await expect(fieldSwitch(page, "Cintura")).toBeChecked()
  await page.getByRole("link", { name: "Voltar" }).click()
  await page.getByRole("link", { name: /^Preferências/ }).click()
  await expect(heightRow(page)).toContainText("172 cm")
})

test("a failed toggle superseded by a later one shows no error and keeps both", async ({
  page,
}) => {
  await mockApi(page)
  await mockProfile(page, {})

  let fieldRequests = 0

  await page.route("**/api/me", async (route) => {
    fieldRequests += 1

    if (fieldRequests === 1) {
      // Lets the second click land before this request fails.
      await new Promise((resolve) => setTimeout(resolve, 300))

      return json(route, saveFailure, 500)
    }

    return route.fallback()
  })
  await page.goto("/settings/fields")

  await fieldSwitch(page, "Gordura").click()
  await fieldSwitch(page, "Cintura").click()

  await expect.poll(() => fieldRequests).toBe(2)
  await expect(fieldSwitch(page, "Gordura")).not.toBeChecked()
  await expect(fieldSwitch(page, "Cintura")).not.toBeChecked()
  await page.waitForTimeout(500)
  await expect(failure(page)).toHaveCount(0)
  await expect(fieldSwitch(page, "Gordura")).not.toBeChecked()
  await expect(fieldSwitch(page, "Cintura")).not.toBeChecked()
})

async function clearHeight(input: import("@playwright/test").Locator) {
  const length = (await input.inputValue()).length

  for (let i = 0; i < length; i++) {
    await input.press("Backspace")
  }
}

test("the weight and length rows show the account's units and each sheet saves its own choice", async ({
  page,
}) => {
  await mockApi(page)
  await mockSessionLanguage(page, "en")

  const patches: unknown[] = []

  await page.route("**/api/me", (route) => {
    patches.push(route.request().postDataJSON())

    return json(route, {
      user: { ...signedInSession.user, language: "en", weightUnit: "lb" },
    })
  })
  await page.goto("/settings/preferences")

  const region = page.getByRole("region", { name: "Language & units" })

  await expect(region.getByRole("button", { name: /Weight/ })).toContainText(
    "Kilograms (kg)",
  )
  await expect(region.getByRole("button", { name: /Lengths/ })).toContainText(
    "Centimeters (cm)",
  )

  await region.getByRole("button", { name: /Weight/ }).click()
  await page.getByRole("radio", { name: "Pounds (lb)" }).click()

  await expect(region.getByRole("button", { name: /Weight/ })).toContainText(
    "Pounds (lb)",
  )
  expect(patches).toEqual([{ weightUnit: "lb" }])
})

test("the height sheet takes feet and inches for an account in inches", async ({
  page,
}) => {
  await mockApi(page)
  await mockSessionLanguage(page, "en")

  const patches: unknown[] = []

  await page.route("**/api/auth/session", (route) =>
    json(route, {
      user: {
        ...signedInSession.user,
        heightCm: 175,
        language: "en",
        lengthUnit: "in",
      },
    }),
  )
  await page.route("**/api/me", (route) => {
    patches.push(route.request().postDataJSON())

    return json(route, {
      user: {
        ...signedInSession.user,
        heightCm: 152,
        language: "en",
        lengthUnit: "in",
      },
    })
  })
  await page.goto("/settings/preferences")

  await expect(page.getByRole("button", { name: /Height/ })).toContainText(
    "5′ 9″",
  )
  await page.getByRole("button", { name: /Height/ }).click()
  await expect(
    page.getByRole("textbox", { name: "Height", exact: true }),
  ).toHaveValue("5")
  await expect(
    page.getByRole("textbox", { name: "Height, inches" }),
  ).toHaveValue("9")

  await page.getByRole("textbox", { name: "Height, inches" }).press("Backspace")
  await page.getByRole("button", { name: "Save" }).click()

  await expect.poll(() => patches).toEqual([{ heightCm: 152 }])
})

test("every field on the field screen has an icon", async ({ page }) => {
  await mockApi(page)
  await mockProfile(page, {})
  await page.goto("/settings/fields")

  const region = page.getByRole("region", { name: "Campos do registro" })

  await expect(region.getByRole("switch")).toHaveCount(12)
  // The twelve optional fields and weight.
  await expect(region.locator("[data-metric-icon]")).toHaveCount(13)
})
