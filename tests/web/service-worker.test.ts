import { beforeEach, describe, expect, it, vi } from "vitest"

const precacheAndRoute = vi.fn()
const cleanupOutdatedCaches = vi.fn()
const createHandlerBoundToURL = vi.fn((url: string) => ({ shell: url }))
const registerRoute = vi.fn()
const NavigationRoute = vi.fn(function (
  this: Record<string, unknown>,
  handler: unknown,
  options: unknown,
) {
  this.handler = handler
  this.options = options
})

vi.mock("workbox-precaching", () => ({
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
}))
vi.mock("workbox-routing", () => ({ NavigationRoute, registerRoute }))

type Listener = (event: Record<string, unknown>) => void

const MANIFEST = [{ revision: null, url: "assets/index-abc.js" }]

/** Imports the worker module against a stubbed worker scope and returns what it registered. */
async function loadWorker(
  windows: Array<Record<string, unknown>> = [],
  navigator: Record<string, unknown> = {
    setAppBadge: vi.fn(async () => undefined),
  },
) {
  const listeners = new Map<string, Listener>()
  const showNotification = vi.fn(async () => undefined)
  const clients = {
    claim: vi.fn(async () => undefined),
    matchAll: vi.fn(async () => windows),
    openWindow: vi.fn(async () => undefined),
  }
  const self = {
    __WB_MANIFEST: MANIFEST,
    clients,
    navigator,
    addEventListener: (type: string, listener: Listener) =>
      listeners.set(type, listener),
    registration: { showNotification },
    skipWaiting: vi.fn(async () => undefined),
  }

  vi.stubGlobal("self", self)
  vi.resetModules()
  await import("../../apps/web/src/service-worker")

  /** Dispatches an event and returns the promise handed to `waitUntil`. */
  async function dispatch(type: string, event: Record<string, unknown>) {
    const waited: Promise<unknown>[] = []

    listeners.get(type)?.({
      ...event,
      waitUntil: (promise: Promise<unknown>) => waited.push(promise),
    })
    await Promise.all(waited)

    return waited.length
  }

  return { clients, dispatch, listeners, self, showNotification }
}

beforeEach(() => {
  vi.clearAllMocks()
})

const pushEvent = (data: unknown) => ({
  data: data === undefined ? null : data,
})
const jsonData = (value: unknown) => ({ json: () => value })

describe("service worker", () => {
  it("precaches the build's asset list and drops caches of older builds", async () => {
    await loadWorker()

    expect(precacheAndRoute).toHaveBeenCalledWith(MANIFEST)
    expect(cleanupOutdatedCaches).toHaveBeenCalled()
  })

  it("serves the app shell for navigations, except the paths the Worker answers itself", async () => {
    await loadWorker()

    expect(createHandlerBoundToURL).toHaveBeenCalledWith("/index.html")

    const [route] = registerRoute.mock.calls[0]
    const denylist = route.options.denylist as RegExp[]
    const denied = (path: string) => denylist.some((rule) => rule.test(path))

    expect(route.handler).toEqual({ shell: "/index.html" })
    expect(denied("/api/auth/github/start")).toBe(true)
    expect(denied("/mcp")).toBe(true)
    expect(denied("/import-format.md")).toBe(true)
    expect(denied("/history")).toBe(false)
    expect(denied("/entry")).toBe(false)
  })

  it("activates a new version at once and takes control of open windows", async () => {
    const { clients, dispatch, self } = await loadWorker()

    await dispatch("install", {})
    expect(self.skipWaiting).toHaveBeenCalled()

    expect(await dispatch("activate", {})).toBe(1)
    expect(clients.claim).toHaveBeenCalled()
  })

  it("shows the payload's title and body with the fixed tag", async () => {
    const { dispatch, showNotification } = await loadWorker()

    await dispatch(
      "push",
      pushEvent(jsonData({ body: "Corpo", title: "Weekilo" })),
    )

    expect(showNotification).toHaveBeenCalledWith(
      "Weekilo",
      expect.objectContaining({ body: "Corpo", tag: "daily-reminder" }),
    )
  })

  it("keeps the notification alive with waitUntil", async () => {
    const { dispatch } = await loadWorker()

    expect(await dispatch("push", pushEvent(jsonData({})))).toBe(1)
  })

  it("marks the app icon with the reminder", async () => {
    const { dispatch, self } = await loadWorker()

    await dispatch("push", pushEvent(jsonData({})))

    expect(self.navigator.setAppBadge).toHaveBeenCalledWith(1)
  })

  it.each([
    ["no Badging API", {}],
    [
      "a failing Badging API",
      {
        setAppBadge: vi.fn(async () => {
          throw new DOMException("denied", "NotAllowedError")
        }),
      },
    ],
  ])("still shows the notification with %s", async (_, navigator) => {
    const { dispatch, showNotification } = await loadWorker([], navigator)

    await dispatch("push", pushEvent(jsonData({})))

    expect(showNotification).toHaveBeenCalled()
  })

  it.each([
    ["no data", pushEvent(undefined)],
    [
      "malformed data",
      {
        data: {
          json: () => {
            throw new SyntaxError("bad json")
          },
        },
      },
    ],
    ["a null payload", pushEvent(jsonData(null))],
    [
      "a payload with the wrong types",
      pushEvent(jsonData({ body: 1, title: 2 })),
    ],
  ])("falls back to the default text for %s", async (_, event) => {
    const { dispatch, showNotification } = await loadWorker()

    await dispatch("push", event)

    expect(showNotification).toHaveBeenCalledWith(
      "Weekilo",
      expect.objectContaining({
        body: "Time to log today's measurement!",
        tag: "daily-reminder",
      }),
    )
  })

  it("writes the default text in the device's language", async () => {
    const { dispatch, showNotification } = await loadWorker([], {
      language: "es-MX",
    })

    await dispatch("push", pushEvent(undefined))

    expect(showNotification).toHaveBeenCalledWith(
      "Weekilo",
      expect.objectContaining({
        body: "¡Es hora de registrar tu medición de hoy!",
      }),
    )
  })

  it.each([
    ["a water reminder", "water", "water-reminder"],
    ["the weekly summary", "weekly", "weekly-summary"],
  ])("shows %s under its own tag, with no badge", async (_, type, tag) => {
    const { dispatch, self, showNotification } = await loadWorker()

    await dispatch(
      "push",
      pushEvent(jsonData({ body: "Corpo", title: "Weekilo", type })),
    )

    expect(showNotification).toHaveBeenCalledWith(
      "Weekilo",
      expect.objectContaining({
        body: "Corpo",
        data: { path: "/" },
        tag,
      }),
    )
    expect(self.navigator.setAppBadge).not.toHaveBeenCalled()
  })

  it("opens Home from a notification that names it", async () => {
    const { clients, dispatch } = await loadWorker([])

    await dispatch("notificationclick", {
      notification: { close: vi.fn(), data: { path: "/" } },
    })

    expect(clients.openWindow).toHaveBeenCalledWith("/")
  })

  it("closes the notification and focuses an open window on Entry", async () => {
    const client = {
      focus: vi.fn(async () => client),
      navigate: vi.fn(async () => client),
    }
    const close = vi.fn()
    const { clients, dispatch } = await loadWorker([client])

    await dispatch("notificationclick", { notification: { close } })

    expect(close).toHaveBeenCalled()
    expect(client.navigate).toHaveBeenCalledWith("/entry")
    expect(client.focus).toHaveBeenCalled()
    expect(clients.openWindow).not.toHaveBeenCalled()
  })

  it("opens Entry when no window is open", async () => {
    const { clients, dispatch } = await loadWorker([])

    await dispatch("notificationclick", { notification: { close: vi.fn() } })

    expect(clients.openWindow).toHaveBeenCalledWith("/entry")
  })

  it("opens Entry when an open window can't be navigated", async () => {
    const client = {
      focus: vi.fn(async () => client),
      navigate: vi.fn(async () => {
        throw new TypeError("uncontrolled client")
      }),
    }
    const { clients, dispatch } = await loadWorker([client])

    await dispatch("notificationclick", { notification: { close: vi.fn() } })

    expect(clients.openWindow).toHaveBeenCalledWith("/entry")
  })
})
