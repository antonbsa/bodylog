import { describe, expect, it } from "vitest"

import { resolveWaterAdjust } from "../../apps/web/src/lib/water-adjust"

describe("resolveWaterAdjust", () => {
  it("adds the amount as a positive log", () => {
    expect(
      resolveWaterAdjust({ digits: "250", mode: "add", totalMl: 0 }),
    ).toEqual({ amountMl: 250 })
  })

  it("removes the amount as a negative log, up to the day's total", () => {
    expect(
      resolveWaterAdjust({ digits: "300", mode: "remove", totalMl: 500 }),
    ).toEqual({ amountMl: -300 })
    expect(
      resolveWaterAdjust({ digits: "500", mode: "remove", totalMl: 500 }),
    ).toEqual({ amountMl: -500 })
  })

  it("refuses to remove more than the total and reports the most allowed", () => {
    expect(
      resolveWaterAdjust({ digits: "501", mode: "remove", totalMl: 500 }),
    ).toEqual({ error: "exceedsTotal", maxMl: 500 })
    expect(
      resolveWaterAdjust({ digits: "10", mode: "remove", totalMl: 0 }),
    ).toEqual({ error: "exceedsTotal", maxMl: 0 })
  })

  it("refuses an empty amount or one outside 10 to 3,000 ml in either mode", () => {
    for (const mode of ["add", "remove"] as const) {
      for (const digits of ["", "0", "9", "3001"]) {
        expect(
          resolveWaterAdjust({ digits, mode, totalMl: 5000 }),
          `${mode} ${digits}`,
        ).toEqual({ error: "range" })
      }
    }
  })
})
