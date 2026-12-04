import { describe, expect, it } from "vitest"

import { buildOverview } from "../../apps/web/src/utils/overview"
import type { Goal } from "../../types/goals"

const TODAY = "2026-06-12"

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: "g1",
    type: "lose",
    targetWeightKg: 72,
    toleranceKg: null,
    deadline: "2026-07-01",
    weeklyRateKg: null,
    targetBodyFatPercentage: null,
    targetMusclePercentage: null,
    targetWaistCm: null,
    startWeightKg: 80,
    startBodyFatPercentage: null,
    startMusclePercentage: null,
    startWaistCm: null,
    startDate: "2026-06-01",
    endDate: null,
    ...overrides,
  }
}

function record(weightKg: number, extra: object = {}, date = TODAY) {
  return { date, weightKg, ...extra }
}

describe("buildOverview", () => {
  it("flags an account without records and shows dashes", () => {
    const overview = buildOverview([], null, TODAY)

    expect(overview.emptyAccount).toBe(true)
    expect(overview.weight.average).toBe("—")
  })

  it("shows a dash, not an empty account, when the window has no record", () => {
    const overview = buildOverview([record(75, {}, "2026-06-01")], null, TODAY)

    expect(overview.emptyAccount).toBe(false)
    expect(overview.weight.average).toBe("—")
  })

  it("averages the window and leaves goal fields empty without a goal", () => {
    const overview = buildOverview(
      [record(75), record(74, {}, "2026-06-08"), record(90, {}, "2026-06-05")],
      null,
      TODAY,
    )

    expect(overview.weight).toMatchObject({
      average: "74,5",
      remaining: null,
      status: null,
      target: null,
    })
    expect(overview.secondary).toEqual([])
  })

  it.each([
    [76, "Adiantado", "toward"],
    [77.1, "No ritmo", "toward"],
    [78.5, "Atrasado", "away"],
  ])("labels a Perder pace of %s as %s", (weight, label, tone) => {
    const { weight: row } = buildOverview([record(weight)], goal(), TODAY)

    expect(row.status).toEqual({ label, tone })
    expect(row.target).toBe("72,0 kg")
    expect(row.remaining).toMatch(/^Faltam \d+,\d kg$/)
  })

  it("shows the remaining distance with the unit", () => {
    const { weight } = buildOverview([record(76)], goal(), TODAY)

    expect(weight.remaining).toBe("Faltam 4,0 kg")
  })

  it("says Meta atingida without a remaining distance", () => {
    const { weight } = buildOverview([record(71.5)], goal(), TODAY)

    expect(weight.status).toEqual({ label: "Meta atingida", tone: "toward" })
    expect(weight.remaining).toBeNull()
  })

  it("puts the remaining distance in the Prazo encerrado status", () => {
    const { weight } = buildOverview(
      [record(75)],
      goal({ deadline: "2026-06-10" }),
      TODAY,
    )

    expect(weight.status).toEqual({
      label: "Prazo encerrado · faltam 3,0 kg",
      tone: "neutral",
    })
    expect(weight.remaining).toBeNull()
  })

  it("shows only the distance for a goal without a deadline or rate", () => {
    const { weight } = buildOverview(
      [record(75)],
      goal({ deadline: null }),
      TODAY,
    )

    expect(weight.status).toBeNull()
    expect(weight.remaining).toBe("Faltam 3,0 kg")
  })

  it("labels Manter inside and outside the band", () => {
    const maintain = goal({
      deadline: null,
      targetWeightKg: 75,
      toleranceKg: 1,
      type: "maintain",
    })

    expect(
      buildOverview([record(75.5)], maintain, TODAY).weight.status,
    ).toEqual({ label: "Na faixa", tone: "toward" })
    expect(buildOverview([record(77)], maintain, TODAY).weight.status).toEqual({
      label: "Fora da faixa",
      tone: "away",
    })
  })

  it("lists each targeted secondary metric with its average, target and status", () => {
    const { secondary } = buildOverview(
      [record(76, { bodyFatPercentage: 19, waistCm: 90 })],
      goal({
        startBodyFatPercentage: 22,
        startWaistCm: 92,
        targetBodyFatPercentage: 16,
        targetWaistCm: 85,
      }),
      TODAY,
    )

    expect(secondary.map((row) => row.metric)).toEqual(["bodyFat", "waist"])
    expect(secondary[0]).toMatchObject({
      average: "19,0",
      remaining: "Faltam 3,0 p.p.",
      target: "16,0 %",
    })
    expect(secondary[1]).toMatchObject({
      average: "90,0",
      remaining: "Faltam 5,0 cm",
      target: "85,0 cm",
    })
  })

  it("shows a dash and no status for a secondary without a value in the window", () => {
    const { secondary } = buildOverview(
      [record(76)],
      goal({ startMusclePercentage: 38, targetMusclePercentage: 42 }),
      TODAY,
    )

    expect(secondary[0]).toMatchObject({
      average: "—",
      remaining: null,
      status: null,
    })
  })

  it("shows only the distance for a Manter secondary target", () => {
    const { secondary } = buildOverview(
      [record(75, { waistCm: 88 })],
      goal({
        startWaistCm: 90,
        targetWaistCm: 85,
        targetWeightKg: 75,
        toleranceKg: 1,
        type: "maintain",
      }),
      TODAY,
    )

    expect(secondary[0].status).toBeNull()
    expect(secondary[0].remaining).toBe("Faltam 3,0 cm")
  })

  it("gives a secondary the tone of its own status", () => {
    const { secondary } = buildOverview(
      [record(76, { musclePercentage: 38 })],
      goal({
        startMusclePercentage: 38,
        targetMusclePercentage: 42,
        deadline: "2026-07-01",
      }),
      TODAY,
    )

    expect(secondary[0].status?.tone).toBe("away")
  })
})
