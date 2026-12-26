import {
  expect,
  type Locator,
  type Page,
  type Route,
  signedInEnglishSession,
  signedInSession,
  test,
  noEventDays,
} from "./fixtures"
import type { Language } from "../../contracts/auth"

const containers = [
  { capacityMl: 250, id: "c1", isDefault: true, name: "Glass" },
  { capacityMl: 500, id: "c2", isDefault: false, name: "Bottle" },
]

function json(route: Route, body: unknown) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
  })
}

async function mockApi(page: Page, session = signedInEnglishSession) {
  await page.route("**/api/auth/session", (route) =>
    json(route, {
      user: {
        ...session.user,
        waterEnabled: true,
        waterStopTime: "22:00",
        waterTargetMl: 2500,
      },
    }),
  )
  await page.route("**/api/goal", (route) => json(route, { goal: null }))
  await page.route("**/api/dashboard/weekly", (route) => {
    const week = {
      averages: { jointPain: {} },
      eventDays: noEventDays,
      isCurrentWeek: true,
      isPartialWeek: true,
      measurementCount: 0,
      weekEndDate: "2026-06-14",
      weekStartDate: "2026-06-08",
    }

    return json(route, {
      current: week,
      previous: { ...week, isCurrentWeek: false, isPartialWeek: false },
    })
  })
  await page.route("**/api/measurements?*", (route) =>
    json(route, { items: [] }),
  )
  await page.route("**/api/water/containers", (route) =>
    json(route, { items: containers }),
  )
  await page.route("**/api/water/today", (route) =>
    json(route, { date: "2026-06-12", logs: [], totalMl: 0 }),
  )
}

test("adding a container focuses its name", async ({ page }) => {
  await mockApi(page)
  await page.goto("/settings/water/containers")
  await page.getByRole("button", { name: "Add container" }).click()

  await expect(page.getByLabel("Name")).toBeFocused()
})

test("editing a container focuses no field, so the phone keyboard stays down", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/settings/water/containers")
  await page.getByRole("button", { name: /^Bottle/ }).click()

  const form = page.getByRole("dialog", { name: "Edit container" })

  await expect(form).toBeVisible()
  await expect(form.locator("input:focus")).toHaveCount(0)
})

/** The empty space between the bottom of `above` and the top of `below`. */
async function gapBetween(above: Locator, below: Locator) {
  const upper = await above.boundingBox()
  const lower = await below.boundingBox()

  return Math.round(lower!.y - (upper!.y + upper!.height))
}

test("a form keeps 24px before its buttons, plus the error line only while there is an error", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/settings/water/containers")
  await page.getByRole("button", { name: /^Bottle/ }).click()

  const form = page.getByRole("dialog", { name: "Edit container" })
  const capacity = form.getByLabel("Capacity")
  const cancel = form.getByRole("button", { name: "Cancel" })

  // The zoom-in scales the boxes until it ends.
  await form.evaluate((el) =>
    Promise.all(el.getAnimations().map((animation) => animation.finished)),
  )
  expect(await gapBetween(capacity, cancel)).toBe(24)

  await capacity.fill("1")
  await form.getByRole("button", { name: "Save" }).click()

  const error = form.getByRole("alert")

  await expect(error).toBeVisible()
  expect(await gapBetween(error, cancel)).toBe(24)
})

test("adjusting today's water focuses the amount", async ({ page }) => {
  await mockApi(page)
  await page.goto("/")
  await page.getByRole("button", { name: "Adjust today's water" }).click()

  await expect(page.getByLabel("Amount")).toBeFocused()
})

test("with a mouse the form is a centered dialog with its actions below the fields", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/settings/water/containers")
  await page.getByRole("button", { name: /^Bottle/ }).click()

  const form = page.getByRole("dialog", { name: "Edit container" })
  const top = (locator: ReturnType<Page["locator"]>) =>
    locator.evaluate((el) => el.getBoundingClientRect().top)

  await expect(form).toHaveAttribute("data-layout", "dialog")

  const capacity = await top(form.getByLabel("Capacity"))
  const cancel = await top(form.getByRole("button", { name: "Cancel" }))
  const save = await top(form.getByRole("button", { name: "Save" }))
  const remove = await top(form.getByRole("button", { name: "Delete" }))

  expect(capacity).toBeLessThan(cancel)
  expect(cancel).toBeLessThan(save)
  expect(save).toBeLessThan(remove)
})

const selectedText = (field: Locator) =>
  field.evaluate((el: HTMLInputElement) =>
    el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0),
  )

async function openContainer(page: Page) {
  await mockApi(page)
  await page.goto("/settings/water/containers")
  await page.getByRole("button", { name: /^Bottle/ }).click()

  const form = page.getByRole("dialog", { name: "Edit container" })

  await expect(form).toBeVisible()

  return {
    capacity: form.getByLabel("Capacity"),
    name: form.getByLabel("Name"),
  }
}

test("with a mouse, clicking a filled field selects nothing", async ({
  page,
}) => {
  const { capacity, name } = await openContainer(page)

  for (const field of [name, capacity]) {
    await field.click()
    await expect(field).toBeFocused()
    // Outlasts the deferred selection a touch screen makes.
    await page.waitForTimeout(300)
    expect(await selectedText(field)).toBe("")
  }

  await capacity.press("Backspace")
  await expect(capacity).toHaveValue("50")
})

test.describe("on a phone", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { height: 844, width: 390 },
  })

  test("a field focused without the page pan is left where it was, with its caret back once the sheet stops", async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto("/settings/water/containers")
    await page.getByRole("button", { name: "Add container" }).click()

    const name = page.getByLabel("Name")

    await expect(name).toBeFocused()
    await expect(name).toBeInViewport()
    // Let the opening slide finish, which brings the caret back.
    await page.waitForTimeout(400)
    expect(
      await name.evaluate((el) => ({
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

    await page.route("**/api/water/containers/c2", (route) => {
      update = route.request().postDataJSON()

      return json(route, {
        container: { ...containers[1], capacityMl: 600, name: "Flask" },
      })
    })
    await page.goto("/settings/water/containers")
    await page.getByRole("button", { name: /^Bottle/ }).click()

    const sheet = page.getByRole("dialog", { name: "Edit container" })

    await expect(sheet).toHaveAttribute("data-layout", "sheet")
    await sheet.getByLabel("Name").fill("Flask")
    await sheet.getByRole("button", { name: "Save" }).click()

    await expect(sheet).toBeHidden()
    expect(update).toEqual({ capacityMl: 500, name: "Flask" })
  })

  test("the title fits between Cancel and Save", async ({ page }) => {
    await page.setViewportSize({ height: 667, width: 375 })
    await mockApi(page, signedInSession)
    await page.goto("/settings/water/containers")
    await page.getByRole("button", { name: "Adicionar recipiente" }).click()

    const title = page
      .getByRole("dialog")
      .getByRole("heading", { name: "Adicionar recipiente" })

    await expect(title).toBeVisible()
    expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    )
  })

  test("the fields and Save sit above where the keyboard opens", async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto("/settings/water/containers")
    await page.getByRole("button", { name: /^Bottle/ }).click()

    const sheet = page.getByRole("dialog", { name: "Edit container" })
    const bottom = (locator: ReturnType<Page["locator"]>) =>
      locator.evaluate((el) => el.getBoundingClientRect().bottom)

    await expect(sheet).toBeVisible()
    // Let the opening slide finish before measuring.
    await page.waitForTimeout(400)
    // iPhone keyboards leave the top 413 px (text) or 458 px (numeric) of an 844 px screen visible.
    expect(await bottom(sheet.getByLabel("Capacity"))).toBeLessThan(413)
    expect(
      await bottom(sheet.getByRole("button", { name: "Save" })),
    ).toBeLessThan(413)
  })

  test("focusing a field leaves the sheet where it is", async ({ page }) => {
    await mockApi(page)
    await page.goto("/settings/water/containers")
    await page.getByRole("button", { name: /^Bottle/ }).click()

    const sheet = page.getByRole("dialog", { name: "Edit container" })
    const box = () =>
      sheet.evaluate((el) => {
        const { height, top } = el.getBoundingClientRect()

        return { height, scrollTop: el.scrollTop, top }
      })

    await expect(sheet).toBeVisible()
    // Let the opening slide finish before reading where the sheet rests.
    await page.waitForTimeout(400)
    const resting = await box()

    await page.getByLabel("Name").tap()
    await page.getByLabel("Capacity").tap()
    await expect(page.getByLabel("Capacity")).toBeFocused()
    await page.waitForTimeout(400)

    expect(await box()).toEqual(resting)
  })

  test("a tapped field takes focus without the page pan, so the header stays put", async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto("/settings/water/containers")
    await page.getByRole("button", { name: /^Bottle/ }).click()

    for (const label of ["Capacity", "Name"]) {
      const field = page.getByLabel(label)

      // iOS pans to where the field is at the moment of focus; above the screen there is nothing to reveal.
      await field.evaluate((el) =>
        el.addEventListener("focus", () => {
          el.dataset.bottomAtFocus = String(el.getBoundingClientRect().bottom)
        }),
      )
      await field.tap()

      await expect(field).toBeFocused()
      expect(
        Number(await field.getAttribute("data-bottom-at-focus")),
      ).toBeLessThan(0)
      await expect(field).toBeInViewport()
      expect(
        await field.evaluate((el: HTMLInputElement) => [
          el.style.opacity,
          el.style.transform,
        ]),
      ).toEqual(["", ""])
    }
  })

  test("tapping a filled field selects its value, so typing replaces it and leaving keeps it", async ({
    page,
  }) => {
    const { capacity, name } = await openContainer(page)

    await capacity.tap()
    await expect.poll(() => selectedText(capacity)).toBe("500")
    await name.tap()
    await expect.poll(() => selectedText(name)).toBe("Bottle")
    await expect(capacity).toHaveValue("500")

    await page.keyboard.type("Flask")
    await expect(name).toHaveValue("Flask")

    await capacity.tap()
    await expect.poll(() => selectedText(capacity)).toBe("500")
    await page.keyboard.type("750")
    await expect(capacity).toHaveValue("750")
  })

  test("a second tap drops the selection, so the value can be edited from its end", async ({
    page,
  }) => {
    const { capacity } = await openContainer(page)

    await capacity.tap()
    await expect.poll(() => selectedText(capacity)).toBe("500")
    await capacity.tap()
    await expect.poll(() => selectedText(capacity)).toBe("")
    await page.keyboard.press("Backspace")
    await expect(capacity).toHaveValue("50")
  })

  test("typing the digit already shown replaces it once, not on every digit", async ({
    page,
  }) => {
    const { capacity } = await openContainer(page)

    await capacity.fill("5")
    await page.getByLabel("Name").tap()
    await capacity.tap()
    await expect.poll(() => selectedText(capacity)).toBe("5")
    await page.keyboard.type("50")
    await expect(capacity).toHaveValue("50")
  })

  test("a form that opens on a filled field selects its value", async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto("/settings/water")
    await page.getByRole("button", { name: /Daily target/ }).click()

    const target = page.getByRole("dialog").getByLabel("Daily target")

    await expect(target).toBeFocused()
    await expect.poll(() => selectedText(target)).toBe("2500")
  })

  test("a form sheet insets its header and fields 16px, with 16px between blocks", async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto("/")
    await page.getByRole("button", { name: "Adjust today's water" }).click()

    const sheet = page.getByRole("dialog")
    const mode = sheet.getByRole("radiogroup", { name: "Add or remove" })

    // Let the opening slide finish before measuring.
    await page.waitForTimeout(400)

    const left = async (locator: Locator) => (await locator.boundingBox())!.x
    const cancelText = await sheet
      .getByRole("button", { name: "Cancel" })
      .evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)

        return range.getBoundingClientRect().left
      })

    // The inset plus the sheet's border.
    expect(await left(mode)).toBe(17)
    expect(cancelText).toBe(17)
    expect(await gapBetween(mode, sheet.getByText("Amount"))).toBe(16)
  })

  test("a bottom sheet insets its content 16px", async ({ page }) => {
    await mockApi(page)
    await page.goto("/settings/preferences")
    await page.getByRole("button", { name: /^Language/ }).click()

    const sheet = page.getByRole("dialog", { name: "Language" })

    await page.waitForTimeout(400)
    expect(
      (await sheet.getByRole("radiogroup").boundingBox())!.x -
        (await sheet.boundingBox())!.x,
    ).toBe(17) // The inset plus the sheet's border.
  })

  for (const [language, rows] of Object.entries({
    en: {
      adjust: "Adjust today's water",
      height: /^Height/,
      stop: /^Stop drinking at/,
      target: /^Daily target/,
    },
    es: {
      adjust: "Ajustar el agua de hoy",
      height: /^Altura/,
      stop: /^Dejar de beber/,
      target: /^Meta diaria/,
    },
    "pt-BR": {
      adjust: "Ajustar a água de hoje",
      height: /^Altura/,
      stop: /^Parar de beber/,
      target: /^Meta diária/,
    },
  })) {
    test(`no form sheet title is cut in ${language}`, async ({ page }) => {
      await mockApi(page, {
        user: { ...signedInSession.user!, language: language as Language },
      })

      const expectWholeTitle = async (opener: Locator) => {
        await opener.click()

        const title = page.getByRole("dialog").getByRole("heading")

        await expect(title).toBeVisible()
        expect(
          await title.evaluate((el) => el.scrollWidth <= el.clientWidth),
          await title.innerText(),
        ).toBe(true)
        await page.keyboard.press("Escape")
        await expect(page.getByRole("dialog")).toBeHidden()
      }

      await page.goto("/")
      await expectWholeTitle(page.getByRole("button", { name: rows.adjust }))
      await page.goto("/settings/water")
      await expectWholeTitle(page.getByRole("button", { name: rows.target }))
      await expectWholeTitle(page.getByRole("button", { name: rows.stop }))
      await page.goto("/settings/preferences")
      await expectWholeTitle(page.getByRole("button", { name: rows.height }))

      await page.goto("/settings/water/containers")
      await expectWholeTitle(page.getByRole("button", { name: /^Bottle/ }))
    })
  }

  for (const [row, path] of [
    ["Daily target", "/settings/water"],
    ["Stop drinking at", "/settings/water"],
    ["Height", "/settings/preferences"],
  ] as const) {
    test(`${row} shows its title once, with the field still labeled`, async ({
      page,
    }) => {
      await mockApi(page)
      await page.goto(path)
      await page.getByRole("button", { name: new RegExp(`^${row}`) }).click()

      const sheet = page.getByRole("dialog", { name: row })

      await expect(sheet.getByLabel(row, { exact: true })).toBeVisible()
      expect(
        (await sheet.locator("label").boundingBox())!.width,
      ).toBeLessThanOrEqual(1)
    })
  }

  test("helper text sits 4px under its label in Settings and in Entry", async ({
    page,
  }) => {
    await mockApi(page, {
      user: {
        ...signedInEnglishSession.user!,
        measurementFields: ["jointPain"],
      },
    })

    const gap = async (label: string, helper: string) =>
      gapBetween(
        page.getByText(label, { exact: true }),
        page.getByText(helper, { exact: true }),
      )

    await page.goto("/settings/water")
    expect(await gap("Stop drinking at", "1–2 h before bed")).toBe(4)

    await page.goto("/entry")
    expect(await gap("Joint pain", "last 24h")).toBe(4)
  })

  for (const [row, field, path] of [
    ["Daily target", "field-water-target", "/settings/water"],
    ["Height", "field-height", "/settings/preferences"],
  ] as const) {
    test(`${row} opens as a sheet with its field focused`, async ({ page }) => {
      await mockApi(page)
      await page.goto(path)
      await page.getByRole("button", { name: new RegExp(`^${row}`) }).click()

      const sheet = page.getByRole("dialog", { name: row })

      await expect(sheet).toHaveAttribute("data-layout", "sheet")
      await expect(sheet.locator(`#${field}`)).toBeFocused()
    })
  }

  test("a time opens as a sheet without focusing its field, so the picker waits for a tap", async ({
    page,
  }) => {
    await mockApi(page)
    await page.goto("/settings/water")
    await page.getByRole("button", { name: /^Stop drinking at/ }).click()

    const sheet = page.getByRole("dialog", { name: "Stop drinking at" })

    await expect(sheet).toHaveAttribute("data-layout", "sheet")
    await expect(sheet.getByLabel("Stop drinking at")).not.toBeFocused()
  })
})
