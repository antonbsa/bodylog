import {
  expect,
  type Page,
  type Route,
  signedInSession,
  test,
} from "./fixtures"

type PushStubOptions = {
  existingSubscription?: boolean
  permission?: "default" | "denied" | "granted"
  requestResult?: "denied" | "granted"
  supported?: boolean
}

type PushCounters = { permissionRequests: number; subscribes: number }

const ENDPOINT = "https://push.example.com/send/device-1"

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

async function mockApi(page: Page, reminderTime: string | null = null) {
  const user = { ...signedInSession.user, reminderTime }
  const calls = {
    deletes: [] as unknown[],
    patches: [] as unknown[],
    posts: [] as unknown[],
  }

  await page.route("**/api/auth/session", (route) => json(route, { user }))
  await page.route("**/api/auth/logout", (route) => json(route, { ok: true }))
  await page.route("**/api/tokens", (route) => json(route, { items: [] }))
  await page.route("**/api/push/vapid-public-key", (route) =>
    json(route, { publicKey: "AQID" }),
  )
  await page.route("**/api/push-subscriptions", (route) => {
    const request = route.request()

    if (request.method() === "POST") {
      calls.posts.push(request.postDataJSON())
    } else {
      calls.deletes.push(request.postDataJSON())
    }

    return json(route, { ok: true })
  })
  await page.route("**/api/me", (route) => {
    const body = route.request().postDataJSON() as { reminderTime?: string }

    calls.patches.push(body)
    Object.assign(user, body)

    return json(route, { user })
  })
  await page.route("**/api/dashboard/weekly", (route) => {
    const week = {
      averages: {},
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
const timeInput = (page: Page) => page.locator('input[type="time"]')
const detail = (page: Page) => page.locator(".reminder-detail")
const counters = (page: Page) =>
  page.evaluate(() => (window as unknown as { __push: PushCounters }).__push)

test("turning the reminder on asks permission, subscribes and saves 07:00", async ({
  page,
}) => {
  await stubPush(page)

  const calls = await mockApi(page)

  await page.goto("/ajustes")
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  await expect(detail(page)).toHaveAttribute("data-open", "false")

  await reminderSwitch(page).click()

  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(detail(page)).toHaveAttribute("data-open", "true")
  await expect(timeInput(page)).toHaveValue("07:00")
  await expect(page.getByText(/^Fuso: /)).toBeVisible()
  expect(calls.patches).toEqual([{ reminderTime: "07:00" }])
  expect(calls.posts).toEqual([
    { endpoint: ENDPOINT, keys: { auth: "auth", p256dh: "p256dh" } },
  ])
  expect(await counters(page)).toEqual({ permissionRequests: 1, subscribes: 1 })
})

test("the time saves on every change and survives turning the switch off and on", async ({
  page,
}) => {
  await stubPush(page)

  const calls = await mockApi(page)

  await page.goto("/ajustes")
  await reminderSwitch(page).click()
  await expect(timeInput(page)).toHaveValue("07:00")
  await timeInput(page).fill("06:30")
  await expect
    .poll(() => calls.patches)
    .toContainEqual({ reminderTime: "06:30" })

  await reminderSwitch(page).click()
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  await expect(detail(page)).toHaveAttribute("data-open", "false")
  expect(calls.deletes).toEqual([{ endpoint: ENDPOINT }])

  await reminderSwitch(page).click()
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(timeInput(page)).toHaveValue("06:30")
  // Permission was already granted and the stored time was kept, not reset to 07:00.
  expect(await counters(page)).toEqual({ permissionRequests: 1, subscribes: 2 })
  expect(calls.patches).toEqual([
    { reminderTime: "07:00" },
    { reminderTime: "06:30" },
  ])
})

test("opening Ajustes with a subscription shows it on and sends it again silently", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })

  const calls = await mockApi(page, "08:15")

  await page.goto("/ajustes")

  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true")
  await expect(timeInput(page)).toHaveValue("08:15")
  await expect.poll(() => calls.posts).toHaveLength(1)
})

test("a denied permission leaves the switch off with one line about settings", async ({
  page,
}) => {
  await stubPush(page, { permission: "denied" })
  await mockApi(page)
  await page.goto("/ajustes")

  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "false")
  await expect(
    page.getByText(
      "Permita as notificações nas configurações do sistema ou do navegador.",
    ),
  ).toBeVisible()
  await expect(page.getByText(/^Fuso: /)).toBeHidden()
})

test("refusing the permission prompt keeps the switch off and shows the line", async ({
  page,
}) => {
  await stubPush(page, { requestResult: "denied" })

  const calls = await mockApi(page)

  await page.goto("/ajustes")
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
  await page.goto("/ajustes")

  await expect(reminderSwitch(page)).toBeDisabled()
  await expect(
    page.getByText("Instale o app na tela de início para receber lembretes"),
  ).toBeVisible()
})

test("signing out deletes this device's subscription first", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })

  const calls = await mockApi(page, "07:00")

  await page.goto("/ajustes")
  await expect(reminderSwitch(page)).toHaveAttribute("aria-checked", "true")
  await page.getByRole("button", { name: "Sair" }).click()
  await page
    .getByRole("alertdialog", { name: "Sair do BodyLog" })
    .getByRole("button", { name: "Sair", exact: true })
    .click()

  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
  expect(calls.deletes).toEqual([{ endpoint: ENDPOINT }])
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
  await page.goto("/ajustes")
  await page.getByRole("button", { name: "Sair" }).click()
  await page
    .getByRole("alertdialog", { name: "Sair do BodyLog" })
    .getByRole("button", { name: "Sair", exact: true })
    .click()

  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
})

test("a slow save of an earlier time never overwrites a later one", async ({
  page,
}) => {
  await stubPush(page, { existingSubscription: true, permission: "granted" })

  const calls = await mockApi(page, "07:00")
  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  // Registered after mockApi, so it sees the request first and holds only the first save.
  let saves = 0

  await page.route("**/api/me", async (route) => {
    if (saves++ === 0) {
      await gate
    }

    await route.fallback()
  })
  await page.goto("/ajustes")
  await expect(timeInput(page)).toHaveValue("07:00")
  await timeInput(page).fill("06:30")
  await timeInput(page).fill("06:45")
  await expect
    .poll(() => calls.patches)
    .toContainEqual({ reminderTime: "06:45" })

  release()
  await expect.poll(() => calls.patches).toHaveLength(2)
  await page.waitForLoadState("networkidle")

  await expect(timeInput(page)).toHaveValue("06:45")
})
