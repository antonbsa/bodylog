import {
  expect,
  type Page,
  type Route,
  signedInSession,
  test,
  noEventDays,
} from "./fixtures"

type PushStubOptions = {
  existingSubscription?: boolean
  permission?: "default" | "denied" | "granted"
  requestResult?: "denied" | "granted"
  supported?: boolean
}

type PushCounters = { permissionRequests: number; subscribes: number }

const ENDPOINT = "https://fcm.googleapis.com/send/device-1"

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  })
}

/** Replaces the browser's push APIs with an in-page fake that records calls on `window.__push`. */
async function stubPush(page: Page, options: PushStubOptions = {}) {
  await page.addInitScript(
    ({
      endpoint,
      existingSubscription,
      permission,
      requestResult,
      supported,
    }) => {
      const counters = { permissionRequests: 0, subscribes: 0 }
      const win = window as unknown as Record<string, unknown>

      win.__push = counters

      if (!supported) {
        Object.defineProperty(window, "PushManager", {
          configurable: true,
          value: undefined,
        })

        return
      }

      let current: object | null = null
      const makeSubscription = () => {
        const subscription = {
          endpoint,
          toJSON: () => ({
            endpoint,
            keys: { auth: "auth", p256dh: "p256dh" },
          }),
          unsubscribe: async () => {
            current = null

            return true
          },
        }

        current = subscription

        return subscription
      }

      if (existingSubscription) {
        makeSubscription()
      }

      let state = permission

      Object.defineProperty(window, "Notification", {
        configurable: true,
        value: {
          get permission() {
            return state
          },
          requestPermission: async () => {
            counters.permissionRequests += 1
            state = requestResult

            return state
          },
        },
      })

      const registration = {
        pushManager: {
          getSubscription: async () => current,
          subscribe: async () => {
            counters.subscribes += 1

            return makeSubscription()
          },
        },
      }

      Object.defineProperty(navigator, "serviceWorker", {
        configurable: true,
        value: {
          getRegistration: async () => registration,
          ready: Promise.resolve(registration),
          register: async () => registration,
        },
      })
    },
    {
      endpoint: ENDPOINT,
      existingSubscription: options.existingSubscription ?? false,
      permission: options.permission ?? "default",
      requestResult: options.requestResult ?? "granted",
      supported: options.supported ?? true,
    },
  )
}

async function mockApi(
  page: Page,
  reminderTime: string | null = null,
  waterEnabled = false,
) {
  const user = { ...signedInSession.user, reminderTime, waterEnabled }
  // The API's flags for this device; a new device that names neither gets the daily reminder.
  let stored: {
    dailyReminder: boolean
    waterReminder: boolean
    weeklySummary: boolean
  } | null = null
  const calls = {
    deletes: [] as unknown[],
    patches: [] as unknown[],
    posts: [] as unknown[],
  }

  await page.route("**/api/auth/session", (route) => json(route, { user }))
  await page.route("**/api/auth/logout", (route) => json(route, { ok: true }))
  await page.route("**/api/tokens", (route) => json(route, { items: [] }))
  await page.route("**/api/goal", (route) => json(route, { goal: null }))
  await page.route("**/api/push/vapid-public-key", (route) =>
    json(route, { publicKey: "AQID" }),
  )
  await page.route("**/api/push-subscriptions", (route) => {
    const request = route.request()

    if (request.method() !== "POST") {
      calls.deletes.push(request.postDataJSON())
      stored = null

      return json(route, { ok: true })
    }

    const body = request.postDataJSON() as {
      dailyReminder?: boolean
      waterReminder?: boolean
      weeklySummary?: boolean
    }

    calls.posts.push(body)
    stored = {
      dailyReminder:
        body.dailyReminder ??
        stored?.dailyReminder ??
        (body.waterReminder === undefined && body.weeklySummary === undefined),
      waterReminder: body.waterReminder ?? stored?.waterReminder ?? false,
      weeklySummary: body.weeklySummary ?? stored?.weeklySummary ?? false,
    }

    return json(route, stored)
  })
  await page.route("**/api/me", (route) => {
    const body = route.request().postDataJSON() as { reminderTime?: string }

    calls.patches.push(body)
    Object.assign(user, body)

    return json(route, { user })
  })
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

  return calls
}

const reminderSwitch = (page: Page) =>
  page.getByRole("switch", { name: /Lembrar de registrar/ })
const timeRow = (page: Page) =>
  page.getByRole("button", { name: /^Horário da pesagem/ })
const timeDialog = (page: Page) =>
  page.getByRole("dialog", { name: "Horário da pesagem" })

async function changeTime(page: Page, time: string) {
  await timeRow(page).click()
  await timeDialog(page)
    .getByLabel("Horário da pesagem", { exact: true })
    .fill(time)
  await timeDialog(page).getByRole("button", { name: "Salvar" }).click()
  await expect(timeDialog(page)).toBeHidden()
}
const detail = (page: Page) =>
  page
    .getByRole("region", { name: "Lembretes" })
    .locator('[data-slot="collapsible-content"]')
const counters = (page: Page) =>
  page.evaluate(() => (window as unknown as { __push: PushCounters }).__push)

/** Records every state the switch shows, from its first render on. */
async function recordSwitchStates(page: Page) {
  await page.addInitScript(() => {
    const states: string[] = []

    Object.assign(window, { __switchStates: states })
    new MutationObserver(() => {
      const state = document
        .getElementById("reminder-switch")
        ?.getAttribute("aria-checked")

      if (state && states.at(-1) !== state) {
        states.push(state)
      }
    }).observe(document, { attributes: true, childList: true, subtree: true })
  })
}

const switchStates = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __switchStates: string[] }).__switchStates,
  )
const cachedReminder = (page: Page) =>
  page.evaluate(() => window.localStorage.getItem("weekilo-reminder-on"))

test("turning the reminder on asks permission, subscribes and saves 07:00", async ({
  page,
}) => {
  await stubPush(page)

  const calls = await mockApi(page)

  await page.goto("/settings/reminders")
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  await expect(detail(page)).toHaveAttribute("data-state", "closed")

  await reminderSwitch(page).click()

  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(detail(page)).toHaveAttribute("data-state", "open")
  await expect(timeRow(page)).toContainText("07:00")
  await expect(timeRow(page)).toContainText("O lembrete chega nesta hora.")
  expect(calls.patches).toEqual([{ reminderTime: "07:00" }])
  expect(calls.posts).toEqual([
    {
      dailyReminder: true,
      endpoint: ENDPOINT,
      keys: { auth: "auth", p256dh: "p256dh" },
      waterReminder: false,
      weeklySummary: false,
    },
  ])
  expect(await counters(page)).toEqual({ permissionRequests: 1, subscribes: 1 })
})

test("the time saves from its dialog and survives turning the switch off and on", async ({
  page,
}) => {
  await stubPush(page)

  const calls = await mockApi(page)

  await page.goto("/settings/reminders")
  await reminderSwitch(page).click()
  await expect(timeRow(page)).toContainText("07:00")
  await changeTime(page, "06:30")
  expect(calls.patches).toContainEqual({ reminderTime: "06:30" })

  await reminderSwitch(page).click()
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  await expect(detail(page)).toHaveAttribute("data-state", "closed")
  expect(calls.deletes).toEqual([{ endpoint: ENDPOINT }])

  await reminderSwitch(page).click()
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(timeRow(page)).toContainText("06:30")
  // Permission was already granted and the stored time was kept, not reset to 07:00.
  expect(await counters(page)).toEqual({ permissionRequests: 1, subscribes: 2 })
  expect(calls.patches).toEqual([
    { reminderTime: "07:00" },
    { reminderTime: "06:30" },
  ])
})

test("a refused time shows the reason in the dialog, which stays open", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })
  await mockApi(page, "08:15")
  await page.route("**/api/me", (route) =>
    json(
      route,
      {
        action: "",
        code: "INVALID_WATER_WINDOW",
        message: "",
        name: "ValidationError",
        statusCode: 400,
      },
      400,
    ),
  )
  await page.goto("/settings/reminders")
  await timeRow(page).click()
  await timeDialog(page)
    .getByLabel("Horário da pesagem", { exact: true })
    .fill("22:00")
  await timeDialog(page).getByRole("button", { name: "Salvar" }).click()

  await expect(timeDialog(page).getByRole("alert")).toContainText(
    "O horário de parar deve ser depois do horário da pesagem.",
  )
  await expect(page.locator('[data-slot="toast"]')).toHaveCount(0)
})

test("opening Reminders with a subscription shows it on and sends it again silently", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })

  const calls = await mockApi(page, "08:15")

  await page.goto("/settings/reminders")

  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(timeRow(page)).toContainText("08:15")
  await expect.poll(() => calls.posts).toHaveLength(1)
})

test("a stored reminder loads switched on and open, and only a toggle animates", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })
  await mockApi(page, "08:15")
  await recordSwitchStates(page)
  await page.goto("/settings/reminders")

  await expect(detail(page)).toHaveAttribute("data-state", "open")
  await expect(detail(page)).toHaveCSS("animation-name", "none")
  expect(await switchStates(page)).toEqual(["true"])
  expect(await cachedReminder(page)).toBe("true")

  await reminderSwitch(page).click()
  await expect(detail(page)).toHaveAttribute("data-state", "closed")
  await reminderSwitch(page).click()
  await expect(detail(page)).toHaveAttribute("data-state", "open")
  await expect(detail(page)).not.toHaveCSS("animation-name", "none")
})

test("the cached state shows first and the browser's answer corrects it", async ({
  page,
}) => {
  await stubPush(page, { permission: "granted" })
  await mockApi(page, "08:15")
  await page.addInitScript(() =>
    window.localStorage.setItem("weekilo-reminder-on", "true"),
  )
  await recordSwitchStates(page)
  await page.goto("/settings/reminders")

  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  await expect(detail(page)).toHaveAttribute("data-state", "closed")
  expect(await switchStates(page)).toEqual(["true", "false"])
  expect(await cachedReminder(page)).toBe("false")
})

const waterSwitch = (page: Page) =>
  page.getByRole("switch", { name: /Lembrar de beber água/ })

test("turning one reminder off on a device keeps the other on", async ({
  page,
}) => {
  await stubPush(page)

  const calls = await mockApi(page, null, true)

  await page.goto("/settings/reminders")
  await reminderSwitch(page).click()
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true")
  await waterSwitch(page).click()
  await expect(waterSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(timeRow(page)).toContainText(
    "O lembrete de registrar chega nesta hora; os de água, a partir dela.",
  )

  await reminderSwitch(page).click()

  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  await expect(waterSwitch(page)).toHaveAttribute("aria-checked", "true")
  // The reminder time starts the water window, so it stays editable.
  await expect(timeRow(page)).toContainText("07:00")
  await expect(timeRow(page)).toContainText(
    "Os lembretes de água começam a partir desta hora.",
  )
  expect(calls.deletes).toEqual([])
  expect(calls.posts.at(-1)).toMatchObject({ dailyReminder: false })
})

test("a device with only the water reminder stays that way on opening Reminders", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })
  await page.addInitScript(() => {
    window.localStorage.setItem("weekilo-reminder-on", "false")
    window.localStorage.setItem("weekilo-water-reminder-on", "true")
  })

  const calls = await mockApi(page, "07:00", true)

  await page.goto("/settings/reminders")

  await expect.poll(() => calls.posts).toHaveLength(1)
  expect(calls.posts[0]).toMatchObject({
    dailyReminder: false,
    waterReminder: true,
  })
  await expect(waterSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
})

test("turning the last reminder off drops the subscription", async ({
  page,
}) => {
  await stubPush(page)

  const calls = await mockApi(page, null, true)

  await page.goto("/settings/reminders")
  await waterSwitch(page).click()
  await expect(waterSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  expect(calls.posts).toMatchObject([{ waterReminder: true }])
  // Only the daily reminder picks a time.
  expect(calls.patches).toEqual([])

  await waterSwitch(page).click()

  await expect(waterSwitch(page)).toHaveAttribute("aria-checked", "false")
  expect(calls.deletes).toEqual([{ endpoint: ENDPOINT }])
})

const weeklySwitch = (page: Page) =>
  page.getByRole("switch", { name: /Resumo semanal da meta/ })

test("the weekly summary turns on by itself, with its own time and no weigh-in time", async ({
  page,
}) => {
  await stubPush(page)

  const calls = await mockApi(page)

  await page.goto("/settings/reminders")
  await expect(
    page.getByText("Defina uma meta para receber aos domingos."),
  ).toBeVisible()
  await weeklySwitch(page).click()

  await expect(weeklySwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  await expect(detail(page)).toHaveAttribute("data-state", "closed")
  expect(calls.patches).toEqual([])
  expect(calls.posts).toMatchObject([
    { dailyReminder: false, waterReminder: false, weeklySummary: true },
  ])

  await weeklySwitch(page).click()

  await expect(weeklySwitch(page)).toHaveAttribute("aria-checked", "false")
  expect(calls.deletes).toEqual([{ endpoint: ENDPOINT }])
})

test("with a goal, the weekly summary says when it arrives", async ({
  page,
}) => {
  await stubPush(page)
  await mockApi(page)
  await page.route("**/api/goal", (route) =>
    json(route, {
      goal: {
        deadline: null,
        endDate: null,
        id: "goal-1",
        startBodyFatPercentage: null,
        startDate: "2026-05-01",
        startMusclePercentage: null,
        startWaistCm: null,
        startWeightKg: 80,
        targetBodyFatPercentage: null,
        targetMusclePercentage: null,
        targetWaistCm: null,
        targetWeightKg: 70,
        toleranceKg: null,
        type: "lose",
        weeklyRateKg: null,
      },
    }),
  )
  await page.goto("/settings/reminders")

  await expect(
    page.getByText("Todo domingo às 20:00, com o progresso da semana."),
  ).toBeVisible()
})

test("turning the other reminders off keeps the weekly summary and its subscription", async ({
  page,
}) => {
  await stubPush(page)

  const calls = await mockApi(page, null, true)

  await page.goto("/settings/reminders")

  for (const item of [weeklySwitch, reminderSwitch, waterSwitch]) {
    await item(page).click()
    await expect(item(page)).toHaveAttribute("aria-checked", "true")
  }

  for (const item of [reminderSwitch, waterSwitch]) {
    await item(page).click()
    await expect(item(page)).toHaveAttribute("aria-checked", "false")
  }

  await expect(weeklySwitch(page)).toHaveAttribute("aria-checked", "true")
  expect(calls.deletes).toEqual([])
})

test("with Water off the water reminder switch is disabled", async ({
  page,
}) => {
  await stubPush(page)
  await mockApi(page)
  await page.goto("/settings/reminders")

  await expect(waterSwitch(page)).toBeDisabled()
  await expect(page.getByText("Ative a Água para usar.")).toBeVisible()
})

test("a denied permission leaves the switch off with one line about settings", async ({
  page,
}) => {
  await stubPush(page, { permission: "denied" })
  await mockApi(page)
  await page.goto("/settings/reminders")

  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  await expect(
    page.getByText(
      "Permita as notificações nas configurações do sistema ou do navegador.",
    ),
  ).toBeVisible()
  await expect(timeRow(page)).toBeHidden()
})

test("refusing the permission prompt keeps the switch off and shows the line", async ({
  page,
}) => {
  await stubPush(page, { requestResult: "denied" })

  const calls = await mockApi(page)

  await page.goto("/settings/reminders")
  await reminderSwitch(page).click()

  await expect(
    page.getByText(
      "Permita as notificações nas configurações do sistema ou do navegador.",
    ),
  ).toBeVisible()
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  expect(calls.patches).toEqual([])
  expect(calls.posts).toEqual([])
})

test("without push support the switch is disabled with the install line", async ({
  page,
}) => {
  await stubPush(page, { supported: false })
  await mockApi(page)
  await page.goto("/settings/reminders")

  await expect(reminderSwitch(page)).toBeDisabled()
  await expect(waterSwitch(page)).toBeDisabled()
  await expect(
    page.getByText("Instale o app na tela de início para receber lembretes"),
  ).toBeVisible()
})

test("signing out deletes this device's subscription first", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })

  const calls = await mockApi(page, "07:00")

  await page.goto("/settings/reminders")
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true")
  await page.getByRole("link", { name: "Voltar" }).click()
  await page.getByRole("button", { name: "Sair" }).click()
  await page
    .getByRole("alertdialog", { name: "Sair do Weekilo" })
    .getByRole("button", { name: "Sair", exact: true })
    .click()

  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
  expect(calls.deletes).toEqual([{ endpoint: ENDPOINT }])
  expect(await cachedReminder(page)).toBe("false")
})

test("signing out still works when deleting the subscription fails", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })
  await mockApi(page, "07:00")
  await page.route("**/api/push-subscriptions", (route) =>
    route.request().method() === "DELETE"
      ? route.fulfill({ status: 500 })
      : json(route, { ok: true }),
  )
  await page.goto("/settings")
  await page.getByRole("button", { name: "Sair" }).click()
  await page
    .getByRole("alertdialog", { name: "Sair do Weekilo" })
    .getByRole("button", { name: "Sair", exact: true })
    .click()

  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
})

test("deleting the account drops this device's subscription, and a failed deletion keeps it", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })

  const calls = await mockApi(page, "07:00")
  let status = 503

  await page.route("**/api/me", (route) => json(route, { ok: true }, status))
  await page.goto("/settings/delete-account")

  const confirmDeletion = async () => {
    await page.getByRole("button", { name: "Excluir conta" }).click()
    await page
      .getByRole("alertdialog", { name: "Excluir sua conta?" })
      .getByRole("button", { name: "Excluir conta" })
      .click()
  }

  await confirmDeletion()
  await expect(page.getByRole("alert")).toBeVisible()
  expect(calls.deletes).toEqual([])

  status = 200
  await confirmDeletion()
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
  expect(calls.deletes).toEqual([{ endpoint: ENDPOINT }])
  expect(await cachedReminder(page)).toBe("false")
})

test("cancelling the time dialog keeps the stored time and saves nothing", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })

  const calls = await mockApi(page, "07:00")

  await page.goto("/settings/reminders")
  await timeRow(page).click()
  await expect(timeDialog(page).getByText(/^Fuso: /)).toBeVisible()
  await timeDialog(page)
    .getByLabel("Horário da pesagem", { exact: true })
    .fill("06:30")
  await timeDialog(page).getByRole("button", { name: "Cancelar" }).click()

  await expect(timeDialog(page)).toBeHidden()
  await expect(timeRow(page)).toContainText("07:00")
  expect(calls.patches).toEqual([])
})

test.describe("on a phone", () => {
  test.use({ hasTouch: true, isMobile: true })

  test("the time opens as a sheet without focusing its field, so the picker waits for a tap", async ({
    page,
  }) => {
    await stubPush(page, { existingSubscription: true, permission: "granted" })
    await mockApi(page, "08:15")
    await page.goto("/settings/reminders")
    await timeRow(page).click()

    await expect(timeDialog(page)).toHaveAttribute("data-layout", "sheet")
    await expect(
      timeDialog(page).getByLabel("Horário da pesagem", { exact: true }),
    ).not.toBeFocused()
  })
})

const storedFlags = (dailyReminder: boolean, waterReminder: boolean) => ({
  dailyReminder,
  waterReminder,
  weeklySummary: false,
})

test("with nothing cached, no switch can be tapped before the server answers", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })
  await mockApi(page, "07:00", true)

  let answer = () => {}
  const held = new Promise<void>((resolve) => {
    answer = resolve
  })

  await page.route("**/api/push-subscriptions", async (route) => {
    await held
    await json(route, storedFlags(false, true))
  })
  await page.goto("/settings/reminders")
  await expect(page.getByText("Lembrar de beber água")).toBeVisible()
  await expect(reminderSwitch(page)).toHaveCount(0)
  answer()

  await expect(waterSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
})

test("a failed re-send doesn't turn its guess into what the device sends next", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })
  await mockApi(page, "07:00", true)

  const posts: unknown[] = []

  await page.route("**/api/push-subscriptions", (route) => {
    posts.push(route.request().postDataJSON())

    return route.fulfill({ status: 500 })
  })
  await page.goto("/settings/reminders")
  await expect.poll(() => posts).toHaveLength(1)
  await page.reload()
  await expect.poll(() => posts).toHaveLength(2)

  expect(posts[1]).not.toHaveProperty("dailyReminder")
  expect(posts[1]).not.toHaveProperty("waterReminder")
  expect(posts[1]).not.toHaveProperty("weeklySummary")
})

test("turning water on sends the daily reminder along, so a lost row keeps it", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })

  const calls = await mockApi(page, "07:00", true)

  await page.goto("/settings/reminders")
  await expect.poll(() => calls.posts).toHaveLength(1)
  await waterSwitch(page).click()
  await expect(waterSwitch(page)).toHaveAttribute("aria-checked", "true")

  expect(calls.posts[1]).toMatchObject({
    dailyReminder: true,
    waterReminder: true,
  })
})

const remindersRow = (page: Page) =>
  page.getByRole("link", { name: /^Lembretes/ })

test("the Settings row shows the time of a daily reminder that is on, and sends the subscription again", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })

  const calls = await mockApi(page, "08:15")

  await page.goto("/settings")

  await expect(remindersRow(page)).toContainText("08:15")
  await expect.poll(() => calls.posts).toHaveLength(1)
})

for (const [water, text] of [
  [true, "Só água"],
  [false, "Desativados"],
] as const) {
  test(`with only the water reminder on, the Settings row reads "${text}" while Water is ${water ? "on" : "off"}`, async ({
    page,
  }) => {
    await stubPush(page, { existingSubscription: true, permission: "granted" })
    await page.addInitScript(() => {
      window.localStorage.setItem("weekilo-reminder-on", "false")
      window.localStorage.setItem("weekilo-water-reminder-on", "true")
    })
    await mockApi(page, "07:00", water)
    await page.goto("/settings")

    await expect(remindersRow(page)).toContainText(text)
  })
}

for (const [water, text] of [
  ["true", "Água e resumo semanal"],
  ["false", "Só resumo semanal"],
] as const) {
  test(`with the weekly summary on and water ${water === "true" ? "on" : "off"}, the Settings row reads "${text}"`, async ({
    page,
  }) => {
    await stubPush(page, { existingSubscription: true, permission: "granted" })
    await page.addInitScript((waterOn) => {
      window.localStorage.setItem("weekilo-reminder-on", "false")
      window.localStorage.setItem("weekilo-water-reminder-on", waterOn)
      window.localStorage.setItem("weekilo-weekly-summary-on", "true")
    }, water)
    await mockApi(page, "07:00", true)
    await page.goto("/settings")

    await expect(remindersRow(page)).toContainText(text)
  })
}

test("a long note leaves the row's caret in place", async ({ page }) => {
  await page.setViewportSize({ height: 844, width: 390 })
  await stubPush(page)
  await mockApi(page, "07:00", true)
  await page.goto("/settings/reminders")
  await reminderSwitch(page).click()
  await waterSwitch(page).click()
  await expect(timeRow(page)).toContainText("a partir dela")

  const row = (await timeRow(page).boundingBox())!
  const caret = (await timeRow(page).locator("svg").boundingBox())!

  expect(caret.x + caret.width).toBeLessThanOrEqual(row.x + row.width)
})
