import { describe, expect, it, vi } from "vitest"

import { clearReminderOnceLogged } from "../../apps/web/src/utils/daily-reminder"

const TODAY = "2026-12-08"

function badgingNavigator() {
  return { clearAppBadge: vi.fn(async () => undefined) }
}

describe("clearReminderOnceLogged", () => {
  it("clears the badge when today is logged", async () => {
    const nav = badgingNavigator()

    await clearReminderOnceLogged(
      [{ date: TODAY }, { date: "2026-12-07" }],
      TODAY,
      nav,
    )

    expect(nav.clearAppBadge).toHaveBeenCalled()
  })

  it.each([
    ["only earlier days are logged", [{ date: "2026-12-07" }]],
    ["nothing is logged", []],
  ])("keeps the badge when %s", async (_, records) => {
    const nav = badgingNavigator()

    await clearReminderOnceLogged(records, TODAY, nav)

    expect(nav.clearAppBadge).not.toHaveBeenCalled()
  })

  it("does nothing without the Badging API", async () => {
    await expect(
      clearReminderOnceLogged([{ date: TODAY }], TODAY, {}),
    ).resolves.toBeUndefined()
  })

  it("ignores a failing Badging API", async () => {
    const nav = {
      clearAppBadge: vi.fn(async () => {
        throw new DOMException("denied", "NotAllowedError")
      }),
    }

    await expect(
      clearReminderOnceLogged([{ date: TODAY }], TODAY, nav),
    ).resolves.toBeUndefined()
  })
})
