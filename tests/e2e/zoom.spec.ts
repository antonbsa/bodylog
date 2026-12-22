import { expect, type Page, signedInSession, test } from "./fixtures"
import { openEntry } from "./open-entry"

async function mockApi(page: Page, authenticated = true) {
  await page.route("**/api/auth/session", async (route) => {
    await route.fulfill({
      body: JSON.stringify(
        authenticated
          ? signedInSession
          : {
              action: "Entre novamente para continuar.",
              code: "SESSION_INVALID",
              message: "Sessão inválida ou expirada.",
              name: "UnauthorizedError",
              statusCode: 401,
            },
      ),
      contentType: "application/json",
      status: authenticated ? 200 : 401,
    })
  })
  await page.route("**/api/measurements/by-date/*", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        action: "Informe outra data.",
        code: "MEASUREMENT_NOT_FOUND",
        message: "Medida não encontrada.",
        name: "NotFoundError",
        statusCode: 404,
      }),
      contentType: "application/json",
      status: 404,
    })
  })
}

async function expectInputsAtLeast16px(page: Page) {
  const sizes = await page
    .locator("input, select, textarea")
    .evaluateAll((elements) =>
      elements.map((element) => parseFloat(getComputedStyle(element).fontSize)),
    )

  expect(sizes.length).toBeGreaterThan(0)
  for (const size of sizes) {
    expect(size).toBeGreaterThanOrEqual(16)
  }
}

test("viewport meta blocks scaling and html only allows panning", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/")

  const content = await page
    .locator('meta[name="viewport"]')
    .getAttribute("content")

  expect(content).toContain("maximum-scale=1")
  expect(content).toContain("user-scalable=no")
  await expect(page.locator("html")).toHaveCSS("touch-action", "pan-x pan-y")
})

test("registration form inputs compute to at least 16px", async ({ page }) => {
  await mockApi(page)
  await openEntry(page, "2026-06-10")
  await expect(page.locator("input").first()).toBeVisible()
  await expectInputsAtLeast16px(page)
})

for (const path of ["/settings/data", "/settings/ai-agents"]) {
  test(`the inputs of ${path} compute to at least 16px`, async ({ page }) => {
    await mockApi(page)
    await page.goto(path)
    await expect(page.locator("input").first()).toBeAttached()
    await expectInputsAtLeast16px(page)
  })
}
