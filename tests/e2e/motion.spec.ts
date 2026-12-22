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

test.beforeEach(async ({ page }) => {
  await page.route("**/api/auth/session", (route) =>
    json(route, signedInEnglishSession),
  )
})

const indicatorOf = (control: Locator) =>
  control.locator('[data-slot="segment-indicator"]')

/** The indicator settles exactly over the segment. */
async function expectOver(control: Locator, segment: Locator) {
  await expect(async () => {
    const fill = (await indicatorOf(control).boundingBox())!
    const box = (await segment.boundingBox())!

    // Whole pixels: the fill is placed from rounded offsets.
    for (const side of ["x", "y", "width", "height"] as const) {
      expect(Math.abs(fill[side] - box[side]), side).toBeLessThanOrEqual(1)
    }
  }).toPass({ timeout: 3000 })
}

/** Taps and returns the horizontal positions the indicator passes through while it moves. */
async function positionsDuring(control: Locator, segment: Locator) {
  const positions = indicatorOf(control).evaluate(
    (el) =>
      new Promise<number[]>((resolve) => {
        const seen: number[] = []

        el.addEventListener(
          "transitionrun",
          () => {
            const sample = () => {
              seen.push(el.getBoundingClientRect().x)

              if (el.getAnimations().length > 0) {
                requestAnimationFrame(sample)
              } else {
                resolve(seen)
              }
            }

            sample()
          },
          { once: true },
        )
      }),
  )

  await segment.click()

  return positions
}

test("the segmented control's fill slides to the chosen option", async ({
  page,
}) => {
  await page.goto("/settings")

  const theme = page.getByRole("radiogroup", { name: "Theme" })
  const system = theme.getByRole("radio", { name: "System" })
  const dark = theme.getByRole("radio", { name: "Dark" })

  await expectOver(theme, system)

  const start = (await system.boundingBox())!.x
  const end = (await dark.boundingBox())!.x
  const positions = await positionsDuring(theme, dark)

  expect(positions.some((x) => x > start + 5 && x < end - 5)).toBe(true)
  await expectOver(theme, dark)
})

test("with reduced motion the segmented control's fill jumps", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/settings")

  const theme = page.getByRole("radiogroup", { name: "Theme" })

  await expect(indicatorOf(theme)).toHaveCSS("transition-duration", "1e-05s")
  await theme.getByRole("radio", { name: "Dark" }).click()
  await expectOver(theme, theme.getByRole("radio", { name: "Dark" }))
})

test("the fill follows its segment when the control changes width", async ({
  page,
}) => {
  await page.goto("/settings")

  const theme = page.getByRole("radiogroup", { name: "Theme" })
  const dark = theme.getByRole("radio", { name: "Dark" })

  await dark.click()
  await page.setViewportSize({ height: 844, width: 330 })
  await expectOver(theme, dark)
})

test("an Entry scale slides through its values, and its fill leaves when cleared", async ({
  page,
}) => {
  await page.route("**/api/measurements**", (route) =>
    json(route, { item: null, items: [], nextCursor: null }),
  )
  await page.goto("/entry")

  const scale = page.getByRole("radiogroup", { name: "Mood" })
  const one = scale.getByRole("radio", { name: "1" })
  const five = scale.getByRole("radio", { name: "5" })
  const fill = indicatorOf(scale)

  await expect(fill).toHaveCSS("opacity", "0")
  await one.click()
  await expect(fill).toHaveCSS("opacity", "1")
  await expectOver(scale, one)

  const middle = (await scale.getByRole("radio", { name: "3" }).boundingBox())!
  const positions = await positionsDuring(scale, five)

  expect(
    positions.some(
      (x) => x > middle.x - middle.width && x < middle.x + middle.width,
    ),
  ).toBe(true)
  await expectOver(scale, five)

  await five.click()
  await expect(fill).toHaveCSS("opacity", "0")
})

test("History's Simple and Detailed switch slides its fill", async ({
  page,
}) => {
  await page.goto("/history")

  const toggle = page.getByRole("switch", { name: "Detailed view" })

  await expectOver(toggle, toggle.getByText("Simple"))
  await toggle.click()
  await expectOver(toggle, toggle.getByText("Detailed"))
})

const copyIcon = (button: Locator) => button.locator('[data-slot="copy-icon"]')

async function expectShown(icon: Locator, shown: "check" | "copy") {
  const [copy, check] = [
    icon.locator("svg").first(),
    icon.locator("svg").last(),
  ]

  await expect(copy).toHaveCSS("opacity", shown === "copy" ? "1" : "0")
  await expect(check).toHaveCSS("opacity", shown === "check" ? "1" : "0")
}

for (const name of ["Copy URL", "Copy instructions"]) {
  test(`the icon of "${name}" turns into a check and back`, async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
    await page.goto("/settings")

    const button = page.getByRole("button", { name })

    await expectShown(copyIcon(button), "copy")
    await button.click()
    await expectShown(copyIcon(button), "check")
    await expectShown(copyIcon(button), "copy")
  })
}

/** Holds the pointer on an element, without the tap that would follow. */
async function press(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded()

  const box = (await target.boundingBox())!

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
}

test("a pressed button shrinks and a pressed row dims", async ({ page }) => {
  await page.goto("/history")

  const retry = page.getByRole("button", { name: "Try again" })

  await expect(retry).toBeVisible({ timeout: 15_000 })
  await expect(retry).toHaveCSS("scale", "none")
  await press(page, retry)
  await expect(retry).toHaveCSS("scale", "0.98")
  await page.mouse.up()
  await expect(retry).toHaveCSS("scale", "none")

  await page.goto("/settings")

  const row = page.getByRole("button", { name: "How to connect" })

  await expect(row).toHaveCSS("opacity", "1")
  await press(page, row)
  await expect(row).toHaveCSS("opacity", "0.6")
})

test("a disabled control doesn't answer a press", async ({ page }) => {
  await page.goto("/entry")

  const nextDay = page.getByRole("button", { name: "Next day" })

  await expect(nextDay).toBeDisabled()

  const fill = await nextDay.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  )

  await press(page, nextDay)
  // Longer than the color transition, so a fill that changed would show.
  await page.waitForTimeout(250)
  await expect(nextDay).toHaveCSS("background-color", fill)
})

test("a closed toast fades out, can't be tapped meanwhile, and is removed", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined })
  })
  await page.goto("/settings")
  await page.getByRole("button", { name: "Copy URL" }).click()

  const pill = page.locator('[data-slot="toast"]')

  await expect(pill).toBeVisible()

  const leaving = pill.evaluate(
    (el: HTMLElement) =>
      new Promise<{ inert: boolean; name: string }>((resolve) => {
        el.addEventListener("animationstart", (event) => {
          if (event.animationName === "exit") {
            resolve({
              inert: el.inert,
              name: event.animationName,
            })
          }
        })
      }),
  )

  await pill.getByRole("button", { name: "Close" }).click()
  expect(await leaving).toEqual({ inert: true, name: "exit" })
  await expect(pill).toHaveCount(0)
})

test("a closed toast is removed with reduced motion too", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined })
  })
  await page.goto("/settings")
  await page.getByRole("button", { name: "Copy URL" }).click()

  const pill = page.locator('[data-slot="toast"]')

  await pill.getByRole("button", { name: "Close" }).click()
  await expect(pill).toHaveCount(0)
})

const EMPTY_GOAL = { goal: null, minStart: null, startReference: {} }

/** The distinct heights an element passes through until its animation ends, starting with the action. */
async function heightsDuring(target: Locator, action: () => Promise<void>) {
  const heights = target.evaluate(
    (el) =>
      new Promise<number[]>((resolve) => {
        const seen = new Set<number>()
        const until = performance.now() + 600

        const sample = () => {
          seen.add(Math.round(el.getBoundingClientRect().height))

          if (performance.now() < until) {
            requestAnimationFrame(sample)
          } else {
            resolve([...seen])
          }
        }

        sample()
      }),
  )

  await action()

  return heights
}

test("a goal's pace fields open by height, each under its divider", async ({
  page,
}) => {
  await page.route("**/api/goal", (route) => json(route, EMPTY_GOAL))
  await page.goto("/meta")

  const pace = page.getByRole("radiogroup", { name: "Deadline or pace" })
  const card = page.locator('[data-slot="card"]', { has: pace })
  const before = (await card.boundingBox())!.height
  const heights = await heightsDuring(card, () =>
    pace.getByRole("radio", { name: "Deadline" }).click(),
  )
  const after = (await card.boundingBox())!.height

  // The row (64px) and its divider.
  expect(after - before).toBe(65)
  expect(heights.some((height) => height > before && height < after)).toBe(true)

  await page.getByRole("radio", { name: "Maintain" }).click()
  await expect(pace).toHaveCount(0)
  await expect(page.locator("#goal-deadline")).toHaveCount(0)
  await expect(page.locator("#goal-tolerance")).toBeVisible()
})

test("picked joints open their scales 8px apart", async ({ page }) => {
  await page.route("**/api/auth/session", (route) =>
    json(route, {
      user: {
        ...signedInEnglishSession.user,
        measurementFields: ["jointPain"],
      },
    }),
  )
  await page.route("**/api/measurements**", (route) =>
    json(route, { items: [] }),
  )
  await page.goto("/entry")
  await page.getByRole("button", { name: "Choose joints" }).click()

  const sheet = page.getByRole("dialog", { name: "Painful joints" })

  await sheet.getByRole("checkbox", { name: "Neck" }).click()
  await sheet.getByRole("checkbox", { name: "Right knee" }).click()
  await sheet.getByRole("button", { name: "Done" }).click()
  await expect(sheet).toHaveCount(0)

  const row = (name: string) =>
    page.locator('[data-slot="field-row"] [data-slot="field-row"]', {
      has: page.getByRole("radiogroup", { name }),
    })
  const neck = (await row("Neck").boundingBox())!
  const knee = (await row("Right knee").boundingBox())!

  expect(knee.y - (neck.y + neck.height)).toBe(8)
})

test("the Trends chart fades when the period changes, not when it is touched", async ({
  page,
}) => {
  const day = (offset: number) => {
    const date = new Date(Date.now() - offset * 86_400_000)

    return date.toISOString().slice(0, 10)
  }
  const points = [12, 9, 6, 3, 1].map((offset, index) => ({
    alcohol: null,
    bodyFatPercentage: null,
    date: day(offset),
    disposition: null,
    energy: null,
    jointPain: {},
    musclePercentage: null,
    sleepHours: null,
    waistCm: null,
    weightKg: 73 - index / 2,
  }))

  await page.route("**/api/trends", (route) => json(route, { points }))
  await page.route("**/api/goal/history", (route) => json(route, { goals: [] }))
  await page.goto("/trends")
  await expect(page.getByTestId("trend-chart")).toBeVisible()
  await page.evaluate(() => {
    const fades = { count: 0 }

    Object.assign(window, { fades })
    document.addEventListener("animationstart", (event) => {
      if (
        (event.target as Element).querySelector(
          ':scope > [data-testid="trend-chart"]',
        )
      ) {
        fades.count += 1
      }
    })
  })

  const fades = () =>
    page.evaluate(
      () => (window as unknown as { fades: { count: number } }).fades.count,
    )

  await page.getByTestId("trend-chart").click()
  await expect(page.getByTestId("trend-marker")).toBeAttached()
  expect(await fades()).toBe(0)
  await page.getByRole("radio", { name: "90d" }).click()
  await expect.poll(fades).toBe(1)
})

test("a card fades in over its skeleton, and shows at once when its data is cached", async ({
  page,
}) => {
  await page.route("**/api/history/weeks*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    await json(route, {
      nextBefore: null,
      weeks: [
        {
          measurements: [],
          summary: {
            averages: { jointPain: {} },
            isCurrentWeek: false,
            isPartialWeek: false,
            measurementCount: 0,
            recordedDates: [],
            weekEndDate: "2026-06-07",
            weekStartDate: "2026-06-01",
          },
        },
      ],
    })
  })
  await page.goto("/history")

  // Only a loaded week has a count; the placeholder's doesn't.
  const count = page.locator('[data-slot="history-week-count"]')
  const animation = () =>
    count.evaluate(
      (el) =>
        getComputedStyle(el.closest("section")!.parentElement!).animationName,
    )

  await expect(count).toHaveText("0/7")
  expect(await animation()).toBe("enter")
  await page.getByRole("link", { name: "Settings" }).click()
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
  await page.getByRole("link", { name: "History" }).click()
  await expect(count).toHaveText("0/7")
  expect(await animation()).toBe("none")
})

/** The screen's own wrapper: the closest animated ancestor of its title. */
const enterAnimation = (page: Page, title: string) =>
  page
    .getByRole("heading", { level: 1, name: title })
    .evaluate((el) => getComputedStyle(el.parentElement!).animationName)

test("switching tabs fades the new screen in and leaves the tab bar still", async ({
  page,
}) => {
  await page.goto("/settings")
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()

  const bar = page.locator('[data-slot="tab-bar"]')
  const barBox = await bar.boundingBox()

  await page.evaluate(() => {
    const names: string[] = []

    Object.assign(window, { names })
    document.addEventListener("animationstart", (event) =>
      names.push(event.animationName),
    )
  })
  await page.getByRole("link", { name: "Trends" }).click()
  await expect(page.getByRole("heading", { name: "Trends" })).toBeFocused()
  expect(await enterAnimation(page, "Trends")).toBe("enter")
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { names: string[] }).names),
    )
    .toContain("enter")
  await expect(bar).toHaveCSS("opacity", "1")
  expect(await bar.boundingBox()).toEqual(barBox)
})

test.describe("with a mouse", () => {
  test.use({ hasTouch: false, isMobile: false })

  test("screens show at once", async ({ page }) => {
    await page.goto("/settings")
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
    expect(await enterAnimation(page, "Settings")).toBe("none")
  })
})

test("a tab turns from gray to blue without dimming when pressed", async ({
  page,
}) => {
  await page.goto("/settings")

  const tab = page.getByRole("link", { name: "Trends" })
  const color = () => tab.evaluate((el) => getComputedStyle(el).color)
  const gray = await color()

  await press(page, tab)
  await expect(tab).toHaveCSS("opacity", "1")
  await page.mouse.up()
  await expect(tab).toHaveAttribute("aria-current", "page")
  await expect(tab).toHaveCSS("transition-duration", "0.2s")
  await expect(tab).toHaveCSS(
    "color",
    await page.getByRole("link", { name: "Trends" }).evaluate((el) => {
      const probe = document.createElement("i")

      probe.className = "text-primary"
      el.ownerDocument.body.append(probe)

      const { color: primary } = getComputedStyle(probe)

      probe.remove()

      return primary
    }),
  )
  expect(await color()).not.toBe(gray)
})

test("holding a control doesn't select its text", async ({ page }) => {
  await page.goto("/settings")

  for (const control of [
    page.getByRole("link", { name: "Trends" }),
    page.getByRole("button", { name: "How to connect" }),
    page.getByRole("link", { name: /^Visible fields/ }),
    page.getByRole("radio", { name: "Dark" }),
    page.locator("label").first(),
  ]) {
    await expect(control).toHaveCSS("user-select", "none")
  }

  await expect(page.getByLabel("MCP server URL")).not.toHaveCSS(
    "user-select",
    "none",
  )
})

test("lines separate the options of a scale, except beside the chosen one", async ({
  page,
}) => {
  await page.goto("/entry")

  const options = page
    .getByRole("radiogroup", { name: "Mood" })
    .getByRole("radio")
  const lines = () =>
    options.evaluateAll((items) =>
      items.map((el) => {
        const { content, opacity } = getComputedStyle(el, "::before")

        return content === "none" ? null : Number(opacity)
      }),
    )

  await expect.poll(lines).toEqual([null, 0.5, 0.5, 0.5, 0.5])
  await options.nth(2).click()
  await expect.poll(lines).toEqual([null, 0.5, 0, 0, 0.5])
})
