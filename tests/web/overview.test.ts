import { describe, expect, it } from "vitest"

import { buildOverview } from "../../apps/web/src/routes/home/lib/overview"
import type { Goal } from "../../contracts/goals"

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
    const overview = buildOverview("pt-BR", [], null, TODAY)

    expect(overview.emptyAccount).toBe(true)
    expect(overview.weight.average).toBe("—")
  })

  it("shows a dash, not an empty account, when the window has no record", () => {
    const overview = buildOverview(
      "pt-BR",
      [record(75, {}, "2026-06-01")],
      null,
      TODAY,
    )

    expect(overview.emptyAccount).toBe(false)
    expect(overview.weight.average).toBe("—")
  })

  it("averages the window and leaves goal fields empty without a goal", () => {
    const overview = buildOverview(
      "pt-BR",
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
    const { weight: row } = buildOverview(
      "pt-BR",
      [record(weight)],
      goal(),
      TODAY,
    )

    expect(row.status).toMatchObject({ label, tone })
    expect(row.target).toBe("72,0 kg")
    expect(row.remaining).toMatch(/^Faltam \d+,\d kg$/)
  })

  it("shows the remaining distance with the unit", () => {
    const { weight } = buildOverview("pt-BR", [record(76)], goal(), TODAY)

    expect(weight.remaining).toBe("Faltam 4,0 kg")
  })

  it("says Meta atingida without a remaining distance", () => {
    const { weight } = buildOverview("pt-BR", [record(71.5)], goal(), TODAY)

    expect(weight.status).toEqual({
      kind: "reached",
      label: "Meta atingida",
      tone: "toward",
    })
    expect(weight.remaining).toBeNull()
    expect(weight.track).toMatchObject({ expected: null, position: 1 })
  })

  it("keeps the remaining distance beside the Prazo encerrado status", () => {
    const { weight } = buildOverview(
      "pt-BR",
      [record(75)],
      goal({ deadline: "2026-06-10" }),
      TODAY,
    )

    expect(weight.status).toEqual({
      kind: "deadline_passed",
      label: "Prazo encerrado",
      tone: "neutral",
    })
    expect(weight.remaining).toBe("Faltam 3,0 kg")
    expect(weight.track).toMatchObject({ expected: null })
  })

  it("shows only the distance for a goal without a deadline or rate", () => {
    const { weight } = buildOverview(
      "pt-BR",
      [record(75)],
      goal({ deadline: null }),
      TODAY,
    )

    expect(weight.status).toBeNull()
    expect(weight.remaining).toBe("Faltam 3,0 kg")
    expect(weight.track).toEqual({
      expected: null,
      from: "80,0 kg · 01/06",
      kind: "path",
      position: 0.625,
      to: "72,0 kg",
    })
  })

  it("places the average and today's expected point on the track from start to target", () => {
    // 11 of 30 days in: expected 80 - 8 × 11/30 ≈ 77,07, so 76 is ahead of it
    const { weight } = buildOverview("pt-BR", [record(76)], goal(), TODAY)

    expect(weight.track).toMatchObject({
      from: "80,0 kg · 01/06",
      kind: "path",
      position: 0.5,
      to: "72,0 kg · 01/07",
    })
    expect(
      weight.track?.kind === "path" ? weight.track.expected : null,
    ).toBeCloseTo(11 / 30, 2)
  })

  it("keeps the track's position at the start when the average moved away", () => {
    const { weight } = buildOverview("pt-BR", [record(81)], goal(), TODAY)

    expect(weight.track).toMatchObject({ position: 0 })
  })

  it("ends a weekly-rate goal's track on the date the rate implies", () => {
    const { weight } = buildOverview(
      "pt-BR",
      [record(76)],
      goal({ deadline: null, weeklyRateKg: 1 }),
      TODAY,
    )

    expect(weight.track).toMatchObject({ to: "72,0 kg · 27/07" })
  })

  it("labels Manter inside and outside the band", () => {
    const maintain = goal({
      deadline: null,
      targetWeightKg: 75,
      toleranceKg: 1,
      type: "maintain",
    })

    expect(
      buildOverview("pt-BR", [record(75.5)], maintain, TODAY).weight.status,
    ).toEqual({ kind: "in_band", label: "Na faixa", tone: "toward" })
    expect(
      buildOverview("pt-BR", [record(77)], maintain, TODAY).weight.status,
    ).toEqual({
      kind: "out_of_band",
      label: "Fora da faixa",
      tone: "away",
    })
  })

  it("words status, remaining distance and target in English", () => {
    const maintain = goal({
      deadline: null,
      targetWeightKg: 75,
      toleranceKg: 1,
      type: "maintain",
    })
    const lose = buildOverview("en", [record(75)], goal(), TODAY).weight

    expect(
      buildOverview("en", [record(75.5)], maintain, TODAY).weight.status,
    ).toMatchObject({ label: "In range" })
    expect(lose.remaining).toBe("3.0 kg to go")
    expect(lose.status?.label).toMatch(/^(Ahead|Behind|On pace)$/)
  })

  it("draws Manter's band in the middle third of the track", () => {
    const maintain = goal({
      deadline: null,
      targetWeightKg: 75,
      toleranceKg: 1,
      type: "maintain",
    })
    const at = (weight: number) =>
      buildOverview("pt-BR", [record(weight)], maintain, TODAY).weight.track

    expect(at(75)).toEqual({
      caption: "Faixa de 74,0 a 76,0 kg",
      end: expect.closeTo(2 / 3),
      kind: "band",
      position: 0.5,
      start: expect.closeTo(1 / 3),
    })
    expect(at(76)).toMatchObject({ position: 4 / 6 })
    expect(at(90)).toMatchObject({ position: 1 })
  })

  it("draws no track for Manter without a tolerance", () => {
    const { weight } = buildOverview(
      "pt-BR",
      [record(76)],
      goal({ deadline: null, targetWeightKg: 75, type: "maintain" }),
      TODAY,
    )

    expect(weight.track).toBeNull()
    expect(weight.remaining).toBe("Faltam 1,0 kg")
  })

  it("lists each targeted secondary metric with its average, target and status", () => {
    const { secondary } = buildOverview(
      "pt-BR",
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
      targetLabel: "máx. 16,0 %",
      track: { kind: "path", position: 0.5 },
    })
    expect(secondary[1]).toMatchObject({
      average: "90,0",
      remaining: "Faltam 5,0 cm",
      target: "85,0 cm",
    })
  })

  it("shows a dash and no status for a secondary without a value in the window", () => {
    const { secondary } = buildOverview(
      "pt-BR",
      [record(76)],
      goal({ startMusclePercentage: 38, targetMusclePercentage: 42 }),
      TODAY,
    )

    expect(secondary[0]).toMatchObject({
      average: "—",
      remaining: null,
      status: null,
      track: null,
    })
  })

  it("draws no track for a secondary without a start value", () => {
    const { secondary } = buildOverview(
      "pt-BR",
      [record(76, { waistCm: 88 })],
      goal({ targetWaistCm: 85 }),
      TODAY,
    )

    expect(secondary[0]).toMatchObject({
      remaining: "Faltam 3,0 cm",
      status: null,
      track: null,
    })
  })

  it("reads a Manter secondary as a floor for muscle and a ceiling for body fat and waist", () => {
    const maintain = (extra: Partial<Goal>) =>
      goal({
        deadline: null,
        targetWeightKg: 75,
        toleranceKg: 1,
        type: "maintain",
        ...extra,
      })
    // The start sits above the floor: still "at least 42", not a move down
    const muscle = (value: number) =>
      buildOverview(
        "pt-BR",
        [record(75, { musclePercentage: value })],
        maintain({ startMusclePercentage: 42.76, targetMusclePercentage: 42 }),
        TODAY,
      ).secondary[0]

    // Within the margin short of the floor, and past it, both count as inside
    expect(muscle(41.8)).toMatchObject({
      remaining: null,
      status: { kind: "in_band", label: "Na faixa", tone: "toward" },
      targetLabel: "mín. 42,0 %",
      track: { kind: "band", end: 1, start: expect.closeTo(1 / 3) },
    })
    expect(muscle(45).status?.kind).toBe("in_band")
    expect(muscle(41.5)).toMatchObject({
      remaining: "Faltam 0,5 p.p.",
      status: null,
      track: { kind: "band" },
    })

    const { secondary } = buildOverview(
      "pt-BR",
      [record(75, { bodyFatPercentage: 16.15, waistCm: 83.5 })],
      maintain({
        startBodyFatPercentage: 16.15,
        startWaistCm: 83.57,
        targetBodyFatPercentage: 16.5,
        targetWaistCm: 78,
      }),
      TODAY,
    )

    expect(secondary[0]).toMatchObject({
      status: { kind: "in_band" },
      targetLabel: "máx. 16,5 %",
      track: { kind: "band", end: expect.closeTo(2 / 3), start: 0 },
    })
    expect(secondary[1]).toMatchObject({
      remaining: "Faltam 5,5 cm",
      status: null,
      targetLabel: "máx. 78,0 cm",
    })
  })

  it("reads a Perder secondary met at the start as a limit on a band track", () => {
    const muscle = (value: number) =>
      buildOverview(
        "pt-BR",
        [record(76, { musclePercentage: value })],
        goal({ startMusclePercentage: 42.76, targetMusclePercentage: 42 }),
        TODAY,
      ).secondary[0]

    expect(muscle(42.6)).toMatchObject({
      remaining: null,
      status: { kind: "reached", label: "Meta atingida", tone: "toward" },
      targetLabel: "mín. 42,0 %",
      track: { caption: "Mínimo 42,0 %", end: 1, kind: "band", start: 0.5 },
    })
    expect(muscle(41.9)).toMatchObject({
      remaining: "Faltam 0,1 p.p.",
      status: null,
      track: { kind: "band", start: 0.5 },
    })
  })

  it("gives a secondary the tone of its own status", () => {
    const { secondary } = buildOverview(
      "pt-BR",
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
