import { UnauthorizedError } from "../../infra/errors"
import { expect, type Page, signedInSession, test } from "./fixtures"
import { openEntry } from "./open-entry"

async function signedIn(page: Page) {
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      body: JSON.stringify(signedInSession),
      contentType: "application/json",
    }),
  )
}

const unauthorizedResponse = {
  body: JSON.stringify(new UnauthorizedError().toJSON()),
  contentType: "application/json",
  status: 401,
}

test("a 401 on a read returns to the login screen", async ({ page }) => {
  await signedIn(page)
  await page.goto("/")
  await expect(page.getByRole("link", { name: "Histórico" })).toBeVisible()

  await page.route("**/api/history/weeks*", (route) =>
    route.fulfill(unauthorizedResponse),
  )
  await page.getByRole("link", { name: "Histórico" }).click()

  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Histórico" })).toHaveCount(0)
})

test("a 401 on a write returns to the login screen", async ({ page }) => {
  await signedIn(page)
  await page.route("**/api/measurements/by-date/*", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill(unauthorizedResponse)
      : route.fulfill({
          body: JSON.stringify({ message: "Medida não encontrada." }),
          contentType: "application/json",
          status: 404,
        }),
  )
  await openEntry(page, "2026-06-10")

  await page.getByLabel("Peso", { exact: true }).pressSequentially("725")
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
})
