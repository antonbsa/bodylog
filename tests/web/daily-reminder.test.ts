import { describe, expect, it, vi } from "vitest"

import { clearReminderOnceLogged } from "../../apps/web/src/routes/home/lib/daily-reminder"

const TODAY = "2026-12-08"

function reminderNavigator(notifications = [{ close: vi.fn() }]) {
  const getNotifications = vi.fn(async () => notifications)

  return {
    clearAppBadge: vi.fn(async () => undefined),
    getNotifications,
    notifications,
    serviceWorker: {
      getRegistration: async () =>
        ({ getNotifications }) as unknown as ServiceWorkerRegistration,
    },
  }
}

describe("clearReminderOnceLogged", () => {
  it("clears the badge when today is logged", async () => {
    const nav = reminderNavigator()

    await clearReminderOnceLogged(
      [{ date: TODAY }, { date: "2026-12-07" }],
      TODAY,
      nav,
    )

    expect(nav.clearAppBadge).toHaveBeenCalled()
  })

  it("closes the reminder notification when today is logged", async () => {
    const nav = reminderNavigator()

    await clearReminderOnceLogged([{ date: TODAY }], TODAY, nav)

    expect(nav.getNotifications).toHaveBeenCalledWith({ tag: "daily-reminder" })
    expect(nav.notifications[0]?.close).toHaveBeenCalled()
  })

  it.each([
    ["only earlier days are logged", [{ date: "2026-12-07" }]],
    ["nothing is logged", []],
  ])("keeps the badge when %s", async (_, records) => {
    const nav = reminderNavigator()

    await clearReminderOnceLogged(records, TODAY, nav)

    expect(nav.clearAppBadge).not.toHaveBeenCalled()
    expect(nav.getNotifications).not.toHaveBeenCalled()
  })

  it("does nothing without the Badging API or a service worker", async () => {
    await expect(
      clearReminderOnceLogged([{ date: TODAY }], TODAY, {}),
    ).resolves.toBeUndefined()
  })

  it("still closes the notification when the Badging API fails", async () => {
    const nav = reminderNavigator()

    nav.clearAppBadge.mockRejectedValue(
      new DOMException("denied", "NotAllowedError"),
    )

    await expect(
      clearReminderOnceLogged([{ date: TODAY }], TODAY, nav),
    ).resolves.toBeUndefined()
    expect(nav.notifications[0]?.close).toHaveBeenCalled()
  })

  it("still clears the badge when listing notifications fails", async () => {
    const nav = reminderNavigator()

    nav.getNotifications.mockRejectedValue(new TypeError("unsupported"))

    await expect(
      clearReminderOnceLogged([{ date: TODAY }], TODAY, nav),
    ).resolves.toBeUndefined()
    expect(nav.clearAppBadge).toHaveBeenCalled()
  })
})
