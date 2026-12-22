import { describe, expect, it } from "vitest"

import { buildOverview } from "../../apps/web/src/routes/home/lib/overview"
import type { Goal } from "../../contracts/goals"
import { METRIC_UNITS } from "../../apps/web/src/lib/units"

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
    expect(weight.track).toMatchObject({ window: null, position: 1 })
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
    expect(weight.track).toMatchObject({ window: null })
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
      from: "80,0 kg · 01/06",
      kind: "path",
      position: 0.625,
      time: null,
      to: "72,0 kg",
      window: null,
    })
  })

  it("places the average and today's pace window on the track from start to target", () => {
    // 11 of 30 days in: expected 80 - 8 × 11/30 ≈ 77,07 ± 0,3 over a track of 8 kg
    const { weight } = buildOverview("pt-BR", [record(76)], goal(), TODAY)

    expect(weight.track).toMatchObject({
      from: "80,0 kg · 01/06",
      kind: "path",
      position: 0.5,
      time: { elapsed: 11, total: 30 },
      to: "72,0 kg · 01/07",
    })

    const window = weight.track?.kind === "path" ? weight.track.window : null

    expect(window?.left).toBeCloseTo((80 - 77.07 - 0.3) / 8 - 0, 2)
    expect(window?.width).toBeCloseTo(0.6 / 8, 2)
  })

  it("clips the window to the track at both ends", () => {
    const at = (today: string, weight: number) =>
      buildOverview("pt-BR", [record(weight, {}, today)], goal(), today).weight
        .track

    // Day 0: the window's near half falls before the start
    const start = at("2026-06-01", 80)

    expect(start).toMatchObject({ window: { left: 0 } })
    expect(start?.kind === "path" ? start.window?.width : null).toBeCloseTo(
      0.3 / 8,
      3,
    )

    // The last day: its far half falls past the target
    const end = at("2026-07-01", 75)
    const window = end?.kind === "path" ? end.window : null

    expect(window?.left).toBeCloseTo(1 - 0.3 / 8, 3)
    expect((window?.left ?? 0) + (window?.width ?? 0)).toBeCloseTo(1, 5)
  })

  it("draws no window once the goal is reached, past its deadline or without a pace", () => {
    const window = (weight: number, extra: Partial<Goal> = {}) => {
      const track = buildOverview("pt-BR", [record(weight)], goal(extra), TODAY)
        .weight.track

      return track?.kind === "path" ? track.window : undefined
    }

    expect(window(71.5)).toBeNull()
    expect(window(75, { deadline: "2026-06-10" })).toBeNull()
    expect(window(75, { deadline: null })).toBeNull()
    expect(window(76)).not.toBeNull()
  })

  it("counts the days elapsed and the days to the deadline", () => {
    const { weight } = buildOverview("pt-BR", [record(76)], goal(), TODAY)

    expect(weight.remainingIn).toBe("Faltam 4,0 kg em 19 dias")
    expect(
      buildOverview("en", [record(76)], goal({ deadline: "2026-06-13" }), TODAY)
        .weight.remainingIn,
    ).toBe("4.0 kg to go in 1 day")
  })

  it("derives the deadline days of a weekly-rate goal from its rate", () => {
    // 8 kg at 1 kg a week: 56 days from 2026-06-01
    const { weight } = buildOverview(
      "pt-BR",
      [record(76)],
      goal({ deadline: null, weeklyRateKg: 1 }),
      TODAY,
    )

    expect(weight.track).toMatchObject({ time: { elapsed: 11, total: 56 } })
    expect(weight.remainingIn).toBe("Faltam 4,0 kg em 45 dias")
  })

  it("has no deadline days without a deadline or once it passed", () => {
    const noDeadline = buildOverview(
      "pt-BR",
      [record(75)],
      goal({ deadline: null }),
      TODAY,
    ).weight
    const passed = buildOverview(
      "pt-BR",
      [record(75)],
      goal({ deadline: "2026-06-10" }),
      TODAY,
    ).weight

    expect(noDeadline.remainingIn).toBeNull()
    expect(passed.remainingIn).toBeNull()
    expect(passed.track).toMatchObject({ time: { elapsed: 9, total: 9 } })
  })

  it("gives no window to a Manter band or a secondary met at the start", () => {
    const maintain = buildOverview(
      "pt-BR",
      [record(75.5)],
      goal({
        deadline: null,
        targetWeightKg: 75,
        toleranceKg: 1,
        type: "maintain",
      }),
      TODAY,
    ).weight

    expect(maintain.track).not.toHaveProperty("window")
    expect(maintain.pace).toBeNull()

    const { secondary } = buildOverview(
      "pt-BR",
      [record(76, { musclePercentage: 42.6 })],
      goal({ startMusclePercentage: 42.76, targetMusclePercentage: 42 }),
      TODAY,
    )

    expect(secondary[0].pace).toBeNull()
  })

  it("places a secondary's average on the pace gauge, the window being its middle third", () => {
    // Body fat 22 to 16 over 30 days: expected on day 11 is 19.8
    const pace = (fat: number) =>
      buildOverview(
        "pt-BR",
        [record(76, { bodyFatPercentage: fat })],
        goal({ startBodyFatPercentage: 22, targetBodyFatPercentage: 16 }),
        TODAY,
      ).secondary[0]

    expect(pace(19.8)).toMatchObject({
      pace: { position: expect.closeTo(0.5, 2) },
      status: { kind: "on_pace" },
    })
    // 0.6 above expected, two margins: behind, a sixth from the left
    expect(pace(20.4).pace?.position).toBeCloseTo(1 / 6, 2)
    expect(pace(20.4).status?.kind).toBe("behind")
    // 0.6 below expected: ahead, a sixth from the right
    expect(pace(19.2).pace?.position).toBeCloseTo(5 / 6, 2)
    expect(pace(19.2).status?.kind).toBe("ahead")
    // Far off either way: clamped
    expect(pace(21.9).pace?.position).toBe(0)
    expect(pace(17).pace?.position).toBe(1)
  })

  it("reads a floor's gauge upward and leaves reached and missing values without one", () => {
    const muscle = (value: number | null) =>
      buildOverview(
        "pt-BR",
        [record(76, value === null ? {} : { musclePercentage: value })],
        goal({ startMusclePercentage: 38, targetMusclePercentage: 42 }),
        TODAY,
      ).secondary[0]

    // Expected on day 11: 38 + 4 × 11/30 ≈ 39.47; 40.2 is 0.73 ahead
    expect(muscle(40.2).status?.kind).toBe("ahead")
    expect(muscle(40.2).pace?.position).toBeGreaterThan(2 / 3)
    expect(muscle(42.5)).toMatchObject({
      pace: null,
      status: { kind: "reached" },
    })
    expect(muscle(null)).toMatchObject({ average: "—", pace: null })
  })

  it("keeps zero and one secondary goals as plain lists", () => {
    expect(
      buildOverview("pt-BR", [record(76)], goal(), TODAY).secondary,
    ).toEqual([])
    expect(
      buildOverview(
        "pt-BR",
        [record(76, { waistCm: 90 })],
        goal({ startWaistCm: 92, targetWaistCm: 85 }),
        TODAY,
      ).secondary,
    ).toHaveLength(1)
  })

  it("builds the legend from the weight path in the account's units", () => {
    const { legend } = buildOverview("en", [record(76)], goal(), TODAY)

    expect(legend).toMatchObject({
      current: "76.0 kg",
      deadline: "07/01",
      margin: "0.3 kg",
      start: "80.0 kg",
      target: "72.0 kg",
    })
    expect(legend?.expected).toBe("77.1 kg")
    // The dot (0.5) is past the window (centered near 0.37), so the pin goes on its left edge
    expect(legend?.windowPin).toBeCloseTo((80 - 77.07 - 0.3) / 8, 2)

    const pounds = buildOverview("en", [record(76)], goal(), TODAY, {
      ...METRIC_UNITS,
      weight: "lb",
    }).legend

    expect(pounds).toMatchObject({
      current: "167.6 lb",
      margin: "0.7 lb",
      start: "176.4 lb",
      target: "158.7 lb",
    })
  })

  it("has no legend without a path track", () => {
    expect(buildOverview("en", [record(76)], null, TODAY).legend).toBeNull()
    expect(
      buildOverview(
        "en",
        [record(75.5)],
        goal({
          deadline: null,
          targetWeightKg: 75,
          toleranceKg: 1,
          type: "maintain",
        }),
        TODAY,
      ).legend,
    ).toBeNull()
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
      targetLabelNoUnit: "máx. 16,0",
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

  it("states every targeted metric's accepted variation, whatever the goal's shape", () => {
    const slack = (overrides: Partial<Goal>) => {
      const overview = buildOverview(
        "en",
        [record(76, { bodyFatPercentage: 18, waistCm: 80 })],
        goal(overrides),
        TODAY,
      )

      return [overview.weight, ...overview.secondary].map((row) => row.slack)
    }

    expect(
      slack({
        startBodyFatPercentage: 22,
        startWaistCm: 78,
        targetBodyFatPercentage: 16,
        targetWaistCm: 82,
      }),
    ).toEqual([
      { amount: "± 0.3 kg", kind: "pace" },
      { amount: "± 0.3 p.p.", kind: "pace" },
      { amount: null, kind: "limit" },
    ])
    expect(
      slack({ startBodyFatPercentage: null, targetBodyFatPercentage: 16 }),
    ).toEqual([
      { amount: "± 0.3 kg", kind: "pace" },
      { amount: null, kind: "noPace" },
    ])
    expect(slack({ deadline: null })).toEqual([
      { amount: null, kind: "noPace" },
    ])
    expect(slack({ deadline: null, weeklyRateKg: 0.5 })).toEqual([
      { amount: "± 0.3 kg", kind: "pace" },
    ])
    expect(
      slack({
        deadline: null,
        targetWaistCm: 78,
        targetWeightKg: 75,
        toleranceKg: 1,
        type: "maintain",
      }),
    ).toEqual([
      { amount: "± 1.0 kg", kind: "tolerance" },
      { amount: "± 0.5 cm", kind: "eased" },
    ])
    expect(
      slack({ deadline: null, targetWeightKg: 75, type: "maintain" }),
    ).toEqual([{ amount: null, kind: "none" }])
    expect(buildOverview("en", [record(76)], null, TODAY).weight.slack).toBe(
      null,
    )
  })

  it("states the margin in the account's units", () => {
    const { weight } = buildOverview("pt-BR", [record(76)], goal(), TODAY, {
      ...METRIC_UNITS,
      weight: "lb",
    })

    expect(weight.slack).toEqual({ amount: "± 0,7 lb", kind: "pace" })
  })
})
