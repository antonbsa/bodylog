import { expect, signInFreshUser, test } from "./fixtures"

test("creates today's measurement and reopens it for editing", async ({
  context,
  page,
}) => {
  await signInFreshUser(context)
  await page.goto("/")

  // Today comes from the app's own link, so a run crossing midnight can't compare two dates.
  const registerLink = page.getByRole("link", { name: "Registrar medida" })
  const href = (await registerLink.getAttribute("href")) ?? ""
  const today = new URL(href, "http://x").searchParams.get("data") ?? ""
  const [, month, day] = today.split("-")

  await registerLink.click()
  await expect(page).toHaveURL(`/registro?data=${today}`)
  await expect(page.getByText("Nova medida", { exact: true })).toBeVisible()

  await page.getByLabel("Peso", { exact: true }).pressSequentially("724")
  await page.getByLabel("Gordura", { exact: true }).pressSequentially("148")
  await page.getByLabel("Notas").fill("Sem café")
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(page).toHaveURL("/")
  await expect(
    page.locator('[data-slot="toast-region"]').getByRole("status"),
  ).toHaveText(`Medida de ${day}/${month} salva`)

  await page.goto(`/registro?data=${today}`)

  await expect(page.getByText("Editando", { exact: true })).toBeVisible()
  await expect(page.getByLabel("Peso", { exact: true })).toHaveValue("72,4")
  await expect(page.getByLabel("Gordura", { exact: true })).toHaveValue("14,8")
  await expect(page.getByLabel("Notas")).toHaveValue("Sem café")
  await expect(page.getByRole("button", { name: "Atualizar" })).toBeVisible()
})

test("saves the body-state fields and reopens them filled", async ({
  context,
  page,
}) => {
  await signInFreshUser(context)

  const enable = await context.request.patch("/api/me", {
    data: {
      measurementFields: [
        "energy",
        "jointPain",
        "alcohol",
        "offProtocol",
        "sick",
      ],
    },
  })

  expect(enable.ok()).toBe(true)

  await page.goto("/registro?data=2026-06-10")
  // The form resets when the day's lookup answers, wiping anything typed before.
  await expect(page.getByText("Nova medida", { exact: true })).toBeVisible()
  await page.getByLabel("Peso", { exact: true }).pressSequentially("724")
  await page
    .getByRole("radiogroup", { name: "Energia" })
    .getByRole("radio", { name: "4" })
    .click()
  await page
    .getByRole("radiogroup", { name: "Dor" })
    .getByRole("radio", { name: "0" })
    .click()
  await page
    .getByRole("radiogroup", { name: "Álcool" })
    .getByRole("radio", { name: /Pouco/ })
    .click()
  await page.getByLabel("Medição fora do protocolo").click()
  await page.getByRole("button", { name: "Salvar" }).click()
  await expect(page).toHaveURL("/")

  await page.goto("/registro?data=2026-06-10")

  await expect(
    page
      .getByRole("radiogroup", { name: "Energia" })
      .getByRole("radio", { name: "4" }),
  ).toHaveAttribute("aria-checked", "true")
  await expect(
    page
      .getByRole("radiogroup", { name: "Dor" })
      .getByRole("radio", { name: "0" }),
  ).toHaveAttribute("aria-checked", "true")
  await expect(
    page
      .getByRole("radiogroup", { name: "Álcool" })
      .getByRole("radio", { name: /Pouco/ }),
  ).toHaveAttribute("aria-checked", "true")
  await expect(page.getByLabel("Medição fora do protocolo")).toBeChecked()
  await expect(page.getByLabel("Doente / com sintomas")).not.toBeChecked()
})
