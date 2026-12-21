import {
  expect,
  type Page,
  type Route,
  signedInEnglishSession,
  test,
} from "./fixtures"

const user = { ...signedInEnglishSession.user, heightCm: 180 }

function json(route: Route, body: unknown) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
  })
}

async function mockApi(page: Page) {
  await page.route("**/api/auth/session", (route) => json(route, { user }))
  await page.route("**/api/goal", (route) => json(route, { goal: null }))
  await page.route("**/api/tokens", (route) => json(route, { items: [] }))
}

async function openHeight(page: Page) {
  await page.goto("/settings")
  await page.getByRole("button", { name: /^Height/ }).click()

  return page.getByRole("dialog", { name: "Height" })
}

test("with a mouse the form is a centered dialog with its actions below the field", async ({
  page,
}) => {
  await mockApi(page)

  const form = await openHeight(page)
  const top = (locator: ReturnType<Page["locator"]>) =>
    locator.evaluate((el) => el.getBoundingClientRect().top)

  await expect(form).toHaveAttribute("data-layout", "dialog")

  const field = await top(form.locator("#field-height"))
  const cancel = await top(form.getByRole("button", { name: "Cancel" }))
  const save = await top(form.getByRole("button", { name: "Save" }))

  expect(field).toBeLessThan(cancel)
  expect(cancel).toBeLessThan(save)
})

test.describe("on a phone", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { height: 844, width: 390 },
  })

  test("the sheet opens with its field focused and the caret back once it stops", async ({
    page,
  }) => {
    await mockApi(page)

    const sheet = await openHeight(page)
    const field = sheet.locator("#field-height")

    await expect(sheet).toHaveAttribute("data-layout", "sheet")
    await expect(field).toBeFocused()
    await expect(field).toBeInViewport()
    // Let the opening slide finish, which brings the caret back.
    await page.waitForTimeout(400)
    expect(
      await field.evaluate((el) => ({
        caretColor: el.style.caretColor,
        opacity: el.style.opacity,
        transform: el.style.transform,
      })),
    ).toEqual({ caretColor: "", opacity: "", transform: "" })
  })

  test("Save in the header submits the form and closes the sheet", async ({
    page,
  }) => {
    await mockApi(page)

    let update: unknown = null

    await page.route("**/api/me", (route) => {
      update = route.request().postDataJSON()

      return json(route, { user })
    })

    const sheet = await openHeight(page)

    await sheet.getByRole("button", { name: "Save" }).click()

    await expect(sheet).toBeHidden()
    expect(update).toEqual({ heightCm: 180 })
  })

  test("the field and Save sit above where the keyboard opens", async ({
    page,
  }) => {
    await mockApi(page)

    const sheet = await openHeight(page)
    const bottom = (locator: ReturnType<Page["locator"]>) =>
      locator.evaluate((el) => el.getBoundingClientRect().bottom)

    await expect(sheet).toBeVisible()
    // Let the opening slide finish before measuring.
    await page.waitForTimeout(400)
    // iPhone keyboards leave the top 413 px (text) or 458 px (numeric) of an 844 px screen visible.
    expect(await bottom(sheet.locator("#field-height"))).toBeLessThan(413)
    expect(
      await bottom(sheet.getByRole("button", { name: "Save" })),
    ).toBeLessThan(413)
  })
})
