import {
  expect,
  type Locator,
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
