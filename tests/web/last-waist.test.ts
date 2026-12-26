import { describe, expect, it } from "vitest"

import { isWaistDue, lastWaistBefore } from "../../apps/web/src/lib/last-waist"
import type { OutboxEntry } from "../../apps/web/src/lib/outbox"
import type { TrendPoint } from "../../contracts/trends"

const point = (date: string, waistCm: number | null): TrendPoint => ({
  alcohol: null,
  bmi: null,
  bodyFatPercentage: null,
  date,
  disposition: null,
  energy: null,
  jointPain: {},
  musclePercentage: null,
  offProtocol: null,
  sick: null,
  restingMetabolismKcal: null,
  sleepHours: null,
  waistCm,
  weightKg: 80,
})

const entry = (overrides: Partial<OutboxEntry>): OutboxEntry => ({
  baseUpdatedAt: null,
  date: "2026-06-08",
  input: { weightKg: 80 },
  op: "put",
  status: "pending",
  userId: "u1",
  ...overrides,
})

describe("lastWaistBefore", () => {
  const points = [
    point("2026-05-20", 86),
    point("2026-06-01", 84),
    point("2026-06-09", null),
    point("2026-06-10", 83),
    point("2026-06-12", 82),
  ]

  it("skips records without a waist and ignores the open date and later ones", () => {
    expect(lastWaistBefore(points, [], "2026-06-10")).toEqual({
      ageInDays: 9,
      waistCm: 84,
    })
  })

  it("counts the age to the open date", () => {
    expect(lastWaistBefore(points, [], "2026-06-11")).toEqual({
      ageInDays: 1,
      waistCm: 83,
    })
    expect(lastWaistBefore(points, [], "2026-05-30")).toEqual({
      ageInDays: 10,
      waistCm: 86,
    })
  })

  it("is null with no earlier waist", () => {
    expect(lastWaistBefore(points, [], "2026-05-20")).toBeNull()
    expect(lastWaistBefore([], [], "2026-06-10")).toBeNull()
  })

  it("uses a waist saved offline", () => {
    const saved = entry({ input: { waistCm: 85, weightKg: 80 } })

    expect(lastWaistBefore(points, [saved], "2026-06-10")).toEqual({
      ageInDays: 2,
      waistCm: 85,
    })
  })

  it("skips a waist cleared or deleted offline, and restores it once the delete failed", () => {
    const cleared = entry({ date: "2026-06-01" })
    const deleted = entry({
      date: "2026-06-01",
      input: undefined,
      op: "delete",
    })
    const older = { ageInDays: 21, waistCm: 86 }

    expect(lastWaistBefore(points, [cleared], "2026-06-10")).toEqual(older)
    expect(lastWaistBefore(points, [deleted], "2026-06-10")).toEqual(older)
    expect(
      lastWaistBefore(points, [{ ...deleted, status: "failed" }], "2026-06-10"),
    ).toEqual({ ageInDays: 9, waistCm: 84 })
  })
})

describe("isWaistDue", () => {
  it.each([
    [1, false],
    [6, false],
    [7, true],
    [13, true],
    [14, false],
    [60, false],
  ])("at %i days is %s", (ageInDays, due) => {
    expect(isWaistDue({ ageInDays, waistCm: 84 })).toBe(due)
  })

  it("is false with no earlier waist", () => {
    expect(isWaistDue(null)).toBe(false)
  })
})
