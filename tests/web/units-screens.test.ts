import { describe, expect, it } from "vitest"

import {
  emptyGoalForm,
  goalErrorParams,
  goalToForm,
  validateGoalForm,
} from "../../apps/web/src/lib/goal-draft"
import {
  goalPreview,
  maintainBandHint,
} from "../../apps/web/src/lib/goal-preview"
import { goalSummaryRows } from "../../apps/web/src/lib/goal-summary"
import { translate, type Translate } from "../../apps/web/src/lib/language"
import { resolveErrorText } from "../../apps/web/src/lib/error-text"
import type { Units } from "../../apps/web/src/lib/units"
import {
  formatHeight,
  heightFromDigits,
  heightToDigits,
  heightToSave,
  validateHeightDigits,
} from "../../apps/web/src/routes/settings/lib/height"
import { buildOverview } from "../../apps/web/src/routes/home/lib/overview"
import {
  getMetricPoints,
  getTrendMetric,
} from "../../apps/web/src/routes/trends/lib/trend-metrics"
import { getGoalLine } from "../../apps/web/src/routes/trends/lib/goal-line"
import type { Goal } from "../../contracts/goals"
import type { TrendPoint } from "../../contracts/trends"

const IMPERIAL: Units = { length: "in", weight: "lb" }
const TODAY = "2026-06-10"
const t: Translate = (key, params) => translate("en", key, params)

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: "g1",
    type: "lose",
    targetWeightKg: 72.57,
    toleranceKg: null,
    deadline: null,
    weeklyRateKg: null,
    targetBodyFatPercentage: null,
    targetMusclePercentage: null,
    targetWaistCm: null,
    startWeightKg: 80,
    startBodyFatPercentage: null,
    startMusclePercentage: null,
    startWaistCm: null,
    startDate: TODAY,
    endDate: null,
    ...overrides,
  }
}

describe("height in the account's length unit", () => {
  it("is typed as feet and inches and stored as whole cm", () => {
    expect(heightFromDigits({ primary: "5", secondary: "9" }, "in")).toBe(175)
    expect(heightFromDigits({ primary: "6", secondary: "" }, "in")).toBe(183)
    expect(heightFromDigits({ primary: "175", secondary: "" }, "cm")).toBe(175)
    expect(heightFromDigits({ primary: "", secondary: "9" }, "in")).toBeNull()
  })

  it("keeps the stored cm when the digits are untouched", () => {
    const shown = heightToDigits(181, "in")

    expect(heightFromDigits(shown, "in")).toBe(180)
    expect(heightToSave(shown, "in", 181)).toBe(181)
    expect(heightToSave({ primary: "6", secondary: "0" }, "in", 181)).toBe(183)
    expect(heightToSave({ primary: "175", secondary: "" }, "cm", 181)).toBe(175)
    expect(heightToSave({ primary: "5", secondary: "9" }, "in", null)).toBe(175)
  })

  it("reads back what was typed", () => {
    expect(heightToDigits(175, "in")).toEqual({ primary: "5", secondary: "9" })
    expect(heightToDigits(175, "cm")).toEqual({
      primary: "175",
      secondary: "",
    })
    expect(heightToDigits(null, "in")).toEqual({ primary: "", secondary: "" })
  })

  it("shows feet and inches in imperial", () => {
    expect(formatHeight("en", 175, t, "in")).toBe("5′ 9″")
    expect(formatHeight("en", 175, t, "cm")).toBe("175 cm")
    expect(formatHeight("en", null, t, "in")).toBe("Not set")
  })

  it("validates against the converted limits", () => {
    const check = (primary: string, secondary: string) =>
      validateHeightDigits({ primary, secondary }, "in", t)

    expect(check("5", "9")).toBe("")
    expect(check("1", "8")).toBe("")
    expect(check("8", "2")).toBe("")
    expect(check("1", "7")).toBe("Use a value between 1′ 8″ and 8′ 2″.")
    expect(check("8", "3")).toBe("Use a value between 1′ 8″ and 8′ 2″.")
    expect(check("5", "12")).not.toBe("")
    expect(check("", "")).toBe("Enter your height.")
  })
})

describe("goal form in lb", () => {
  it("shows the stored goal as typed and stores what was typed", () => {
    const form = goalToForm(
      goal({ toleranceKg: 0.91, type: "maintain" }),
      IMPERIAL,
    )

    expect(form.weightDigits).toBe("1600")
    expect(form.toleranceDigits).toBe("20")

    const result = validateGoalForm(
      { ...form, startDate: TODAY },
      TODAY,
      null,
      null,
      null,
      IMPERIAL,
    )

    expect(result).toMatchObject({
      ok: true,
      value: { targetWeightKg: 72.57, toleranceKg: 0.91 },
    })
  })

  it("reads a weekly pace back unchanged with 1 decimal", () => {
    const form = goalToForm(goal({ weeklyRateKg: 0.23 }), IMPERIAL)

    expect(form.rateDigits).toBe("5")
    expect(
      validateGoalForm(
        { ...form, startDate: TODAY },
        TODAY,
        null,
        null,
        null,
        IMPERIAL,
      ),
    ).toMatchObject({ ok: true, value: { weeklyRateKg: 0.23 } })
  })

  it("converts the waist target", () => {
    const form = goalToForm(goal({ targetWaistCm: 81.28 }), IMPERIAL)

    expect(form.secondaryDigits.waistCm).toBe("320")
  })

  it("summarizes and previews in lb", () => {
    expect(
      goalSummaryRows("en", goal({ weeklyRateKg: 0.23 }), t, IMPERIAL),
    ).toEqual([
      { label: "Objective", value: "Lose · 160.0 lb" },
      { label: "Pace", value: "0.5 lb per week" },
    ])

    const state = { ...emptyGoalForm(TODAY), weightDigits: "1600" }

    expect(goalPreview("en", state, 80, t, IMPERIAL)).toMatchObject({
      current: "176.4",
      detail: "16.4 lb to target",
      target: "160.0",
    })
  })

  it("names the current weight of a Manter hint in lb", () => {
    const state = {
      ...emptyGoalForm(TODAY),
      toleranceDigits: "10",
      type: "maintain" as const,
      weightDigits: "1500",
    }

    expect(maintainBandHint("en", state, 80, t, IMPERIAL)).toContain("176.4 lb")
  })

  it("states limits and current values of the errors in the account's units", () => {
    const text = (code: string, params: object) =>
      resolveErrorText(
        "en",
        code,
        goalErrorParams({ code, params: params as never }, IMPERIAL),
      ).message

    expect(text("GOAL_TARGET_WEIGHT_OUT_OF_RANGE", { max: 300, min: 20 })).toBe(
      "The target weight must be between 44.1 and 661.3.",
    )
    expect(text("GOAL_WEEKLY_RATE_TOO_SMALL", { min: 0.01 })).toBe(
      "Enter a weekly pace of at least 0.1 lb.",
    )
    expect(text("GOAL_LOSE_TARGET_NOT_BELOW_CURRENT", { current: 80 })).toBe(
      "To lose weight, the target must be below the current weight (176.4 lb).",
    )
    expect(
      text("GOAL_SECONDARY_TARGET_EQUALS_CURRENT", {
        current: 82.55,
        metric: "waist",
      }),
    ).toContain("(32.5)")
  })
})

describe("screens in lb and in", () => {
  it("shows the Home overview average, target and remaining distance in lb", () => {
    const overview = buildOverview(
      "en",
      [{ date: TODAY, weightKg: 81.87 }],
      goal({ deadline: "2026-07-01" }),
      TODAY,
      IMPERIAL,
    )

    expect(overview.weight.unit).toBe("lb")
    expect(overview.weight.average).toBe("180.5")
    expect(overview.weight.target).toBe("160.0 lb")
    expect(overview.weight.remaining).toBe("20.5 lb to go")
  })

  const points: TrendPoint[] = [
    {
      bmi: null,
      bodyFatPercentage: 20,
      date: "2026-06-09",
      disposition: null,
      energy: null,
      alcohol: null,
      jointPain: {},
      musclePercentage: 40,
      restingMetabolismKcal: null,
      sleepHours: 7,
      waistCm: 82.55,
      weightKg: 81.87,
    },
  ]

  it("plots weight, mass and waist in the account's units", () => {
    expect(getMetricPoints(points, "weightKg", "%", IMPERIAL)).toEqual([
      { date: "2026-06-09", value: 180.5 },
    ])
    expect(getMetricPoints(points, "waistCm", "%", IMPERIAL)[0].value).toBe(
      32.5,
    )
    expect(
      getMetricPoints(points, "bodyFatPercentage", "mass", IMPERIAL)[0].value,
    ).toBe(36.1)
    expect(getMetricPoints(points, "sleepHours", "%", IMPERIAL)[0].value).toBe(
      7,
    )
    expect(getTrendMetric("weightKg", "%", IMPERIAL)).toMatchObject({
      changeUnit: "lb",
      unit: "lb",
    })
    expect(getTrendMetric("bodyFatPercentage", "mass", IMPERIAL).unit).toBe(
      "lb",
    )
    expect(getTrendMetric("bodyFatPercentage", "%", IMPERIAL).unit).toBe("%")
  })

  it("draws the goal line in lb", () => {
    const line = getGoalLine(
      [goal({ endDate: null, startDate: "2026-06-01" })],
      "weightKg",
      "%",
      "2026-06-01",
      TODAY,
      IMPERIAL,
    )

    expect(line[0].points.at(-1)?.value).toBe(160)
  })
})
