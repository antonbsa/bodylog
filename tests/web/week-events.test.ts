import { describe, expect, it } from "vitest"

import type { MarkedTrendPoint } from "../../apps/web/src/lib/outbox-overlay"
import {
  getEventReadout,
  getWeekJoints,
  getWeekOccurrences,
} from "../../apps/web/src/routes/home/lib/week-events"

const MONDAY = "2026-11-09"

function point(
  date: string,
  overrides: Partial<MarkedTrendPoint> = {},
): MarkedTrendPoint {
  return {
    alcohol: null,
    bmi: null,
    bodyFatPercentage: null,
    date,
    disposition: null,
    energy: null,
    jointPain: {},
    musclePercentage: null,
    offProtocol: null,
    restingMetabolismKcal: null,
    sick: null,
    sleepHours: null,
    waistCm: null,
    weightKg: 72,
    ...overrides,
  }
}

describe("getWeekOccurrences", () => {
  const points = [
    point("2026-11-08", { alcohol: 3 }),
    point("2026-11-09", { alcohol: 1 }),
    point("2026-11-10", { alcohol: 0 }),
    point("2026-11-15", { alcohol: 2, pending: true }),
    point("2026-11-16", { alcohol: 3 }),
  ]

  it("counts the days of that week alone, changes waiting to sync included", () => {
    expect(getWeekOccurrences(points, "alcohol", MONDAY)).toEqual({
      days: 2,
      highestLevel: 2,
    })
  })

  it("has no level without an occurrence", () => {
    expect(getWeekOccurrences(points, "sick", MONDAY)).toEqual({
      days: 0,
      highestLevel: null,
    })
  })
})

it("lists the week's joints once each, in catalog order", () => {
  expect(
    getWeekJoints(
      [
        point("2026-11-08", { jointPain: { neck: 1 } }),
        point("2026-11-09", { jointPain: { kneeRight: 1 } }),
        point("2026-11-10", { jointPain: { kneeRight: 2, shoulderLeft: 1 } }),
      ],
      MONDAY,
    ),
  ).toEqual(["shoulderLeft", "kneeRight"])
})

describe("getEventReadout", () => {
  it("tells no alcohol from an unrecorded day", () => {
    expect(getEventReadout("en", point(MONDAY), "alcohol")).toBe("not recorded")
    expect(
      getEventReadout("en", point(MONDAY, { alcohol: 0 }), "alcohol"),
    ).toBe("None")
    expect(
      getEventReadout("en", point(MONDAY, { alcohol: 2 }), "alcohol"),
    ).toBe("Moderate")
  })

  it("reads a flag as marked or not", () => {
    expect(getEventReadout("en", point(MONDAY, { sick: true }), "sick")).toBe(
      "marked",
    )
    expect(getEventReadout("en", point(MONDAY), "offProtocol")).toBe(
      "not marked",
    )
  })

  it("names the joints strongest first and counts those past the limit", () => {
    const day = point(MONDAY, {
      jointPain: { kneeRight: 4, neck: 1, shoulderLeft: 2 },
    })

    expect(getEventReadout("en", day, "jointPain")).toBe(
      "Right knee 4/5, Left shoulder 2/5, Neck 1/5",
    )
    expect(getEventReadout("en", day, "jointPain", "all", 2)).toBe(
      "Right knee 4/5, Left shoulder 2/5 +1",
    )
    expect(getEventReadout("en", day, "jointPain", "neck")).toBe("Neck 1/5")
    expect(getEventReadout("en", day, "jointPain", "hipLeft")).toBe(
      "no pain recorded",
    )
  })
})
