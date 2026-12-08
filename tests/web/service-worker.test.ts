import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"

import { describe, expect, it, vi } from "vitest"

const source = readFileSync("apps/web/public/service-worker.js", "utf8")

type Listener = (event: Record<string, unknown>) => void

/** Runs the worker script against a stubbed worker scope and returns what it registered. */
function loadWorker(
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
    clients,
    navigator,
    addEventListener: (type: string, listener: Listener) =>
      listeners.set(type, listener),
    registration: { showNotification },
    skipWaiting: vi.fn(async () => undefined),
  }

  runInNewContext(source, { self })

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

const pushEvent = (data: unknown) => ({
  data: data === undefined ? null : data,
})
const jsonData = (value: unknown) => ({ json: () => value })

describe("service worker", () => {
  it("has no fetch handler, so it never sits between the app and the network", () => {
    const { listeners } = loadWorker()

    expect([...listeners.keys()].sort()).toEqual([
      "activate",
      "install",
      "notificationclick",
      "push",
    ])
  })

  it("activates a new version at once and takes control of open windows", async () => {
    const { clients, dispatch, self } = loadWorker()

    await dispatch("install", {})
    expect(self.skipWaiting).toHaveBeenCalled()

    expect(await dispatch("activate", {})).toBe(1)
    expect(clients.claim).toHaveBeenCalled()
  })

  it("shows the payload's title and body with the fixed tag", async () => {
    const { dispatch, showNotification } = loadWorker()

    await dispatch(
      "push",
      pushEvent(jsonData({ body: "Corpo", title: "BodyLog" })),
    )

    expect(showNotification).toHaveBeenCalledWith(
      "BodyLog",
      expect.objectContaining({ body: "Corpo", tag: "daily-reminder" }),
    )
  })

  it("keeps the notification alive with waitUntil", async () => {
    const { dispatch } = loadWorker()

    expect(await dispatch("push", pushEvent(jsonData({})))).toBe(1)
  })

  it("marks the app icon with the reminder", async () => {
    const { dispatch, self } = loadWorker()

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
    const { dispatch, showNotification } = loadWorker([], navigator)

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
    const { dispatch, showNotification } = loadWorker()

    await dispatch("push", event)

    expect(showNotification).toHaveBeenCalledWith(
      "BodyLog",
      expect.objectContaining({
        body: "Hora de registrar sua medição de hoje!",
        tag: "daily-reminder",
      }),
    )
  })

  it("closes the notification and focuses an open window on Registro", async () => {
    const client = {
      focus: vi.fn(async () => client),
      navigate: vi.fn(async () => client),
    }
    const close = vi.fn()
    const { clients, dispatch } = loadWorker([client])

    await dispatch("notificationclick", { notification: { close } })

    expect(close).toHaveBeenCalled()
    expect(client.navigate).toHaveBeenCalledWith("/registro")
    expect(client.focus).toHaveBeenCalled()
    expect(clients.openWindow).not.toHaveBeenCalled()
  })

  it("opens Registro when no window is open", async () => {
    const { clients, dispatch } = loadWorker([])

    await dispatch("notificationclick", { notification: { close: vi.fn() } })

    expect(clients.openWindow).toHaveBeenCalledWith("/registro")
  })

  it("opens Registro when an open window can't be navigated", async () => {
    const client = {
      focus: vi.fn(async () => client),
      navigate: vi.fn(async () => {
        throw new TypeError("uncontrolled client")
      }),
    }
    const { clients, dispatch } = loadWorker([client])

    await dispatch("notificationclick", { notification: { close: vi.fn() } })

    expect(clients.openWindow).toHaveBeenCalledWith("/registro")
  })
})
