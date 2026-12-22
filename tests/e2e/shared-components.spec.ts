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

async function mockSession(page: Page) {
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInEnglishSession),
  )
}

/** The message and "Try again" of a failed load sit on separate lines, sharing their left edge. */
async function expectStacked(alert: Locator) {
  const message = (await alert.locator("p").boundingBox())!
  const retry = (await alert
    .getByRole("button", { name: "Try again" })
    .boundingBox())!

  expect(Math.round(retry.y - (message.y + message.height))).toBe(12)
  expect(Math.round(retry.x)).toBe(Math.round(message.x))
}

for (const path of ["/meta", "/entry"]) {
  test(`a failed load on ${path} stacks the message and Try again`, async ({
    page,
  }) => {
    await mockSession(page)
    await page.goto(path)

    const alert = page
      .getByRole("alert")
      .filter({ has: page.getByRole("button", { name: "Try again" }) })

    await expect(alert).toBeVisible({ timeout: 15_000 })
    await expectStacked(alert)
  })
}
