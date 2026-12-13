import { expect, signInFreshUser, test } from "./fixtures"

test("opens authenticated and logout ends the session on the server", async ({
  context,
  page,
}) => {
  await signInFreshUser(context)

  await page.goto("/")
  await expect(
    page
      .getByRole("region", { name: "Últimos 7 dias" })
      .getByRole("button", { name: "Registrar hoje" }),
  ).toBeVisible()

  const session = (await context.cookies()).find(
    ({ name }) => name === "bodylog_session",
  )
  expect(session).toBeDefined()

  await page.goto("/settings")
  await page.getByRole("button", { name: "Sair" }).click()
  await page
    .getByRole("alertdialog", { name: "Sair do BodyLog" })
    .getByRole("button", { name: "Sair", exact: true })
    .click()

  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible()
  // Replaying the old cookie proves the row is gone, not just the browser's copy.
  const replayed = await context.request.get("/api/auth/session", {
    headers: { cookie: `bodylog_session=${session?.value}` },
  })
  expect(replayed.status()).toBe(401)
})

test("a session removed mid-use returns to the login screen on the next read", async ({
  context,
  page,
}) => {
  await signInFreshUser(context)
  await page.goto("/")
  await expect(
    page
      .getByRole("region", { name: "Últimos 7 dias" })
      .getByRole("button", { name: "Registrar hoje" }),
  ).toBeVisible()

  await context.clearCookies()
  await page.getByRole("link", { name: "Histórico" }).click()

  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible()
})
