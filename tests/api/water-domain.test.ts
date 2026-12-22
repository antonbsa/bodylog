import { describe, expect, it } from "vitest"

import {
  isWaterCheckDue,
  suggestedWaterTargetMl,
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

describe("isWaterCheckDue", () => {
  const day = {
    startTime: "08:00",
    stopTime: "22:00",
    targetMl: 3100,
    defaultContainerMl: 1100,
  }
  /** The runs of the job, every 15 minutes of the day, that find a check due. */
  const checks = (
    input: Partial<typeof day> & { totalMl?: number; lastLog?: string },
  ) => {
    const { lastLog, totalMl = 0, ...window } = input
    const due: string[] = []

    for (let now = 0; now < 24 * 60; now += 15) {
      if (
        isWaterCheckDue({
          ...day,
          ...window,
          lastLogMinutes: lastLog === undefined ? null : hm(lastLog),
          nowMinutes: now,
          totalMl,
        })
      ) {
        due.push(
          `${String(Math.floor(now / 60)).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}`,
        )
      }
    }

    return due
  }

  it("starts when the first container should be finished and repeats every 2 h", () => {
    expect(checks({})).toEqual(["13:00", "15:00", "17:00", "19:00", "21:00"])
  })

  it("moves to when the next container should be finished after a log", () => {
    expect(checks({ totalMl: 1100, lastLog: "09:00" })).toEqual([
      "18:00",
      "20:00",
    ])
    expect(checks({ totalMl: 600, lastLog: "11:00" })[0]).toBe("15:45")
    expect(checks({ totalMl: 1700, lastLog: "16:00" })).toEqual(["20:45"])
  })

  it("waits 2 h after a log that leaves the account far behind", () => {
    expect(checks({ totalMl: 200, lastLog: "17:10" })).toEqual([
      "19:15",
      "21:15",
    ])
  })

  it("waits 2 h after the window start with a small container", () => {
    expect(checks({ defaultContainerMl: 200 })[0]).toBe("10:00")
    expect(
      checks({ defaultContainerMl: 200, totalMl: 200, lastLog: "07:00" })[0],
    ).toBe("10:00")
  })

  it("has one check 2 h before the end when a container or less is missing", () => {
    expect(checks({ totalMl: 2200, lastLog: "14:00" })).toEqual(["20:00"])
    expect(checks({ totalMl: 2000, lastLog: "14:00" })).toEqual(["20:00"])
    expect(checks({ totalMl: 2200, lastLog: "19:00" })).toEqual(["21:00"])
    expect(checks({ totalMl: 2200, lastLog: "20:30" })).toEqual([])
  })

  it("has no check once the target is reached", () => {
    expect(checks({ totalMl: 3100, lastLog: "15:00" })).toEqual([])
  })

  it("has no check for a window that is not positive", () => {
    expect(checks({ startTime: "21:00", stopTime: "21:00" })).toEqual([])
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
