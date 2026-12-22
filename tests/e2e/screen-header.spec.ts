import {
  expect,
  type Locator,
  type Page,
  type Route,
  signedInEnglishSession,
  test,
} from "./fixtures"

test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { height: 844, width: 390 },
})

function json(route: Route, body: unknown) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
  })
}

async function mockApi(page: Page) {
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInEnglishSession),
  )
  await page.route("**/api/goal", (route) =>
    json(route, { goal: null, minStart: null, startReference: {} }),
  )
  await page.route("**/api/measurements?*", (route) =>
    json(route, { items: [] }),
  )
}

/** Where "Cancel" sits in its header and how it reads; the header's left edge is the screen's or the sheet's. */
async function cancelLook(header: Locator) {
  return header
    .getByRole("button", { name: "Cancel" })
    .evaluate((button: HTMLElement) => {
      const outer = button.closest("header")!.getBoundingClientRect()
      const box = button.getBoundingClientRect()
      const text = document.createRange()

      text.selectNodeContents(button)

      const { color, fontSize, fontWeight } = getComputedStyle(button)

      return {
        color,
        fontSize,
        fontWeight,
        height: box.height,
        textInset: Math.round(
          text.getBoundingClientRect().left -
            outer.left -
            button.closest("header")!.clientLeft,
        ),
        top: Math.round(box.top - outer.top),
      }
    })
}

function titleLook(title: Locator) {
  return title.evaluate((el) => {
    const { color, fontSize, fontWeight, textAlign } = getComputedStyle(el)

    return { color, fontSize, fontWeight, textAlign }
  })
}

test("Entry, Goal and a form sheet share one header", async ({ page }) => {
  await mockApi(page)

  await page.goto("/settings/preferences")
  await page.getByRole("button", { name: /^Height/ }).click()

  const sheet = page.getByRole("dialog", { name: "Height" })

  // Let the opening slide finish before measuring.
  await page.waitForTimeout(400)
  const sheetCancel = await cancelLook(sheet.locator("header"))
  const sheetTitle = await titleLook(
    sheet.getByRole("heading", { name: "Height" }),
  )

  expect(sheetCancel).toMatchObject({ height: 48, textInset: 16, top: 4 })

  await page.goto("/meta")
  const goalTitle = page
    .getByRole("banner")
    .getByRole("heading", { level: 1, name: "Set goal" })

  await expect(goalTitle).toBeFocused()
  expect(await cancelLook(page.getByRole("banner"))).toEqual(sheetCancel)
  expect(await titleLook(goalTitle)).toEqual(sheetTitle)
  // The content starts 16px under the header, as in a form sheet.
  const header = (await page.getByRole("banner").boundingBox())!
  const content = (await page
    .locator("#goal-form > :first-child")
    .boundingBox())!

  expect(Math.round(content.y - (header.y + header.height))).toBe(16)

  await page.goto("/entry")
  expect(await cancelLook(page.getByRole("banner"))).toEqual(sheetCancel)
})
