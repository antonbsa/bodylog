import { describe, expect, it } from "vitest"

import {
  suggestedWaterTargetMl,
  waterChecks,
  waterPace,
} from "../../domain/water"

const hm = (time: string) => {
  const [h, m] = time.split(":").map(Number)

  return h * 60 + m
}

describe("suggestedWaterTargetMl", () => {
  it("is 35 ml/kg of the latest weight, rounded to 100 ml", () => {
    expect(suggestedWaterTargetMl(80)).toBe(2800)
    expect(suggestedWaterTargetMl(72.4)).toBe(2500)
    expect(suggestedWaterTargetMl(73)).toBe(2600)
  })

  it("is 2,500 ml with no weight", () => {
    expect(suggestedWaterTargetMl(null)).toBe(2500)
  })
})

describe("waterChecks", () => {
  const window = { startTime: "07:00", stopTime: "21:00" }

  it("falls every 2h20 for 3,000 ml with a 500 ml default, none at the end", () => {
    expect(
      waterChecks({ ...window, targetMl: 3000, defaultContainerMl: 500 }),
    ).toEqual(["09:20", "11:40", "14:00", "16:20", "18:40"].map(hm))
  })

  it("keeps checks at least 2 h apart with a 200 ml default", () => {
    const checks = waterChecks({
      ...window,
      targetMl: 3000,
      defaultContainerMl: 200,
    })

    expect(checks).toEqual(["09:48", "12:36", "15:24", "18:12"].map(hm))
    expect(checks).not.toContain(hm("21:00"))

    let previous = hm("07:00")

    for (const check of checks) {
      expect(check - previous).toBeGreaterThanOrEqual(120)
      previous = check
    }
  })

  it("has no checks for a window that is not positive", () => {
    expect(
      waterChecks({
        startTime: "21:00",
        stopTime: "21:00",
        targetMl: 3000,
        defaultContainerMl: 500,
      }),
    ).toEqual([])
  })
})

describe("waterPace", () => {
  const base = {
    startTime: "07:00",
    stopTime: "21:00",
    targetMl: 2800,
    defaultContainerMl: 500,
  }

  it("expects half the target at the middle of the window", () => {
    expect(waterPace({ ...base, totalMl: 0, nowMinutes: hm("14:00") })).toEqual(
      {
        state: "behind",
        expectedMl: 1400,
        shortfallMl: 1400,
        shortfallContainers: 2.8,
      },
    )
  })

  it("is on pace when the total reaches the expected amount", () => {
    expect(
      waterPace({ ...base, totalMl: 1400, nowMinutes: hm("14:00") }).state,
    ).toBe("on_pace")
  })

  it("is reached once the total reaches the target", () => {
    expect(
      waterPace({ ...base, totalMl: 2800, nowMinutes: hm("21:30") }),
    ).toMatchObject({ state: "reached", shortfallMl: 0 })
  })

  it("expects nothing before the window and the whole target after it", () => {
    expect(
      waterPace({ ...base, totalMl: 0, nowMinutes: hm("06:00") }).expectedMl,
    ).toBe(0)
    expect(
      waterPace({ ...base, totalMl: 100, nowMinutes: hm("23:00") }),
    ).toMatchObject({ state: "behind", expectedMl: 2800, shortfallMl: 2700 })
  })
})
