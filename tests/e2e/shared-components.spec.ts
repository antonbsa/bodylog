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

/** How an option row in a sheet reads: its height, weight and the inset of its first content. */
function rowLook(row: Locator) {
  return row.evaluate((el: HTMLElement) => ({
    fontWeight: getComputedStyle(el).fontWeight,
    height: el.getBoundingClientRect().height,
    inset: Math.round(
      el.firstElementChild!.getBoundingClientRect().left -
        el.getBoundingClientRect().left,
    ),
  }))
}

const OPTION_ROW = { fontWeight: "500", height: 48, inset: 12 }

test("every list in a sheet shares one option row", async ({ page }) => {
  await page.route("**/api/auth/session", (route) =>
    json(route, {
      user: {
        ...signedInEnglishSession.user,
        waterEnabled: true,
        waterStopTime: "22:00",
        waterTargetMl: 2500,
      },
    }),
  )
  await page.route("**/api/water/containers", (route) =>
    json(route, {
      items: [
        { capacityMl: 300, id: "a", isDefault: true, name: "Glass" },
        { capacityMl: 900, id: "b", isDefault: false, name: "Flask" },
      ],
    }),
  )
  await page.route("**/api/water/today", (route) =>
    json(route, { logs: [], totalMl: 0 }),
  )

  await page.goto("/")
  await page.getByRole("button", { name: "Other containers" }).click()
  const water = page.getByRole("dialog").getByRole("button", { name: /^Flask/ })
  await expect(water).toBeVisible()
  expect(await rowLook(water)).toEqual(OPTION_ROW)

  await page.goto("/settings/preferences")
  await page.getByRole("button", { name: /^Language/ }).click()
  const choice = page.getByRole("dialog").getByRole("radio").first()
  await expect(choice).toBeVisible()
  expect(await rowLook(choice)).toEqual(OPTION_ROW)

  await page.goto("/trends")
  await page.getByRole("button", { name: /^Metric/ }).click()
  const metric = page.getByRole("dialog").getByRole("radio").first()
  await expect(metric).toBeVisible()
  expect(await rowLook(metric)).toEqual(OPTION_ROW)
})

/** The gaps around a section title and how it reads. */
function titleSpacing(title: Locator) {
  return title.evaluate((el) => {
    const { fontSize, fontWeight, marginBottom, marginTop } =
      getComputedStyle(el)

    return { fontSize, fontWeight, marginBottom, marginTop }
  })
}

const TITLE_LOOK = { fontSize: "14px", fontWeight: "600" }

test("section titles keep 16px above and 8px below", async ({ page }) => {
  await mockSession(page)
  await page.route("**/api/goal", (route) =>
    json(route, { goal: null, minStart: null, startReference: {} }),
  )

  await page.goto("/meta")

  for (const name of ["Objective", "Start"]) {
    expect(
      await titleSpacing(page.getByRole("heading", { level: 2, name })),
    ).toEqual({ ...TITLE_LOOK, marginBottom: "8px", marginTop: "16px" })
  }
})

test("Home's card titles share the section title look", async ({ page }) => {
  await mockSession(page)
  await page.goto("/")

  const titles = page.getByRole("heading", { level: 2 })

  await expect(titles).toHaveCount(2)

  for (const title of await titles.all()) {
    expect(await titleSpacing(title)).toEqual({
      ...TITLE_LOOK,
      marginBottom: "0px",
      marginTop: "0px",
    })
  }
})

async function iconSize(button: Locator) {
  const box = (await button.locator("svg").last().boundingBox())!

  return box.width
}

test("icon buttons are 44px with a 20px icon", async ({ page }) => {
  await mockSession(page)
  await page.goto("/settings/data")

  const info = page.getByRole("button", { name: "CSV format" })

  await expect(info).toBeVisible()
  expect(await info.boundingBox()).toMatchObject({ height: 44, width: 44 })
  expect(await iconSize(info)).toBe(20)

  await page.goto("/entry")

  const previous = page.getByRole("button", { name: "Previous day" })

  await expect(previous).toBeVisible()
  expect(await previous.boundingBox()).toMatchObject({ height: 44, width: 44 })
  expect(await iconSize(previous)).toBe(20)
})

test("down carets are 16px", async ({ page }) => {
  await mockSession(page)
  await page.goto("/trends")

  const metric = page.getByRole("button", { name: /^Metric/ })

  await expect(metric).toBeVisible()
  expect(await iconSize(metric)).toBe(16)
})

test("Set a goal on Home is a link to the goal page", async ({ page }) => {
  await mockSession(page)
  await page.route("**/api/goal", (route) =>
    json(route, { goal: null, minStart: null, startReference: {} }),
  )
  await page.route("**/api/measurements?*", (route) =>
    json(route, {
      items: [{ date: "2026-06-12", id: "m1", weightKg: 72 }],
    }),
  )
  await page.clock.setFixedTime(new Date(2026, 5, 12, 12))
  await page.goto("/")

  const link = page.getByRole("link", { name: "Set a goal" })

  await expect(link).toHaveCSS("text-decoration-line", "underline")
  await link.click()
  await expect(
    page.getByRole("heading", { level: 1, name: "Set goal" }),
  ).toBeVisible()
})

test("Revoke on an API token is a destructive text button", async ({
  page,
}) => {
  await mockSession(page)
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
  await page.goto("/settings/ai-agents")

  const revoke = page.getByRole("button", { name: /Claude/ })

  await expect(revoke).toHaveAttribute("data-variant", "plain-danger")
  // The taller button doesn't grow the row past its text and 8px above and below.
  const row = page.getByRole("listitem")
  const text = (await row.locator(":scope > span").boundingBox())!

  expect((await row.boundingBox())?.height).toBe(text.height + 16)
})

/** The space a row keeps between its content and its edges, where the dividers are. */
function rowPadding(row: Locator) {
  return row.evaluate((el) => {
    const { borderTopWidth, paddingBottom, paddingTop } = getComputedStyle(el)

    return { borderTopWidth, paddingBottom, paddingTop }
  })
}

const FIRST_ROW = {
  borderTopWidth: "0px",
  paddingBottom: "8px",
  paddingTop: "8px",
}
const NEXT_ROW = { ...FIRST_ROW, borderTopWidth: "1px" }

test("fields in a card row keep 8px to the divider in Entry and Goal", async ({
  page,
}) => {
  await page.route("**/api/auth/session", (route) =>
    json(route, {
      user: {
        ...signedInEnglishSession.user,
        measurementFields: [
          "bodyFatPercentage",
          "disposition",
          "energy",
          "jointPain",
          "offProtocol",
          "sick",
        ],
      },
    }),
  )
  await page.route("**/api/goal", (route) =>
    json(route, { goal: null, minStart: null, startReference: {} }),
  )

  const rowOf = (text: string) =>
    page.locator("[data-slot=field-row]").filter({ hasText: text })

  await page.goto("/entry")
  await expect(rowOf("Weight")).toBeVisible()
  expect(await rowPadding(rowOf("Weight"))).toEqual(FIRST_ROW)

  for (const name of ["Body fat", "Energy", "Joint pain", "Sick"]) {
    expect(await rowPadding(rowOf(name)), name).toEqual(NEXT_ROW)
  }

  await page.goto("/meta")
  await expect(page.locator("#goal-start-date")).toBeVisible()
  expect(
    await rowPadding(
      page.locator("[data-slot=field-row]", {
        has: page.locator("#goal-start-date"),
      }),
    ),
  ).toEqual(FIRST_ROW)
  expect(
    await rowPadding(
      page.locator("[data-slot=field-row]", {
        has: page.locator("#goal-target-waistCm"),
      }),
    ),
  ).toEqual(NEXT_ROW)
})

for (const path of ["/entry", "/meta"]) {
  test(`${path} keeps its submit button in the fixed footer and leaves room for it`, async ({
    page,
  }) => {
    await mockSession(page)
    await page.route("**/api/goal", (route) =>
      json(route, { goal: null, minStart: null, startReference: {} }),
    )
    await page.goto(path)

    const footer = page.getByRole("contentinfo")
    const button = footer.getByRole("button", { name: "Save" })

    await expect(button).toBeVisible()

    const bar = (await footer.boundingBox())!
    const box = (await button.boundingBox())!

    expect(bar.y + bar.height).toBe(844)
    expect(box).toMatchObject({ height: 48, width: 390 - 32, x: 16 })
    // The 1px border sits above the 12px.
    expect(box.y - bar.y).toBe(13)
    await expect(page.locator("main")).toHaveCSS(
      "padding-bottom",
      `${bar.height + 16}px`,
    )
  })
}

test("the sign-in buttons are stacked 8px apart", async ({ page }) => {
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      body: JSON.stringify({ code: "SESSION_INVALID" }),
      contentType: "application/json",
      status: 401,
    }),
  )
  await page.goto("/")

  const github = page.getByRole("link", { name: "Sign in with GitHub" })

  await expect(github).toBeVisible()

  const first = (await github.boundingBox())!
  const second = (await page
    .getByRole("link", { name: "Sign in with Google" })
    .boundingBox())!

  expect(second.y - (first.y + first.height)).toBe(8)
})
