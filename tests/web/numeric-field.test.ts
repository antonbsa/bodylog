import { describe, expect, it } from "vitest"

import {
  numericField,
  type FieldKey,
} from "../../apps/web/src/lib/numeric-field"
import { METRIC_UNITS, type Units } from "../../apps/web/src/lib/units"

const IMPERIAL: Units = { length: "in", weight: "lb" }

describe("numericField input", () => {
  it("takes its label, unit and masking from the field and the account's units", () => {
    expect(numericField("weightKg", IMPERIAL).input).toEqual({
      decimals: 1,
      label: "metric.weightKg",
      maxDigits: 4,
      unit: "lb",
    })
    expect(numericField("waistCm", IMPERIAL).input.unit).toBe("in")
    expect(numericField("waistCm", METRIC_UNITS).input.unit).toBe("cm")
    expect(numericField("sleepHours", IMPERIAL).input.unit).toBe("h")
    expect(numericField("restingMetabolismKcal", IMPERIAL).input).toMatchObject(
      { decimals: 0, maxDigits: 4, unit: "kcal" },
    )
    expect(numericField("bodyFatPercentage", IMPERIAL).input.maxDigits).toBe(3)
  })

  it("gives tolerance and weekly rate the weight unit and their own labels", () => {
    expect(numericField("toleranceKg", IMPERIAL).input).toMatchObject({
      label: "goal.tolerance.label",
      unit: "lb",
    })
    expect(numericField("weeklyRateKg", METRIC_UNITS).input).toMatchObject({
      decimals: 2,
      label: "goal.rate.label",
      unit: "kg",
    })
    expect(numericField("weeklyRateKg", IMPERIAL).input.decimals).toBe(1)
  })
})

describe("numericField conversion", () => {
  const cases: Array<[FieldKey, Units, number, string]> = [
    ["weightKg", METRIC_UNITS, 80.5, "805"],
    ["weightKg", IMPERIAL, 81.87, "1805"],
    ["waistCm", METRIC_UNITS, 82.5, "825"],
    ["waistCm", IMPERIAL, 82.55, "325"],
    ["bodyFatPercentage", IMPERIAL, 24.1, "241"],
    ["restingMetabolismKcal", METRIC_UNITS, 1650, "1650"],
    ["sleepHours", METRIC_UNITS, 7.5, "75"],
    ["toleranceKg", IMPERIAL, 1.36, "30"],
    ["weeklyRateKg", METRIC_UNITS, 0.25, "25"],
    ["weeklyRateKg", IMPERIAL, 0.23, "5"],
  ]

  it.each(cases)("round-trips %s in %o", (key, units, stored, digits) => {
    const field = numericField(key, units)

    expect(field.digits(stored)).toBe(digits)
    expect(field.stored(digits, null)).toBe(stored)
  })

  it("is empty for an unset value and for empty digits", () => {
    const field = numericField("weightKg", IMPERIAL)

    expect(field.digits(null)).toBe("")
    expect(field.digits(undefined)).toBe("")
    expect(field.stored("", 80)).toBeNull()
  })

  it("keeps the stored value when the digits are left as shown", () => {
    expect(numericField("weightKg", IMPERIAL).stored("1764", 80)).toBe(80)
    expect(numericField("waistCm", IMPERIAL).stored("354", 90)).toBe(90)
    expect(numericField("toleranceKg", IMPERIAL).stored("29", 1.3)).toBe(1.3)
    expect(numericField("weeklyRateKg", IMPERIAL).stored("10", 0.47)).toBe(0.47)
  })

  it("converts edited digits from the account's units", () => {
    expect(numericField("weightKg", IMPERIAL).stored("1765", 80)).toBe(80.06)
    expect(numericField("weightKg", IMPERIAL).stored("1764", null)).toBe(80.01)
  })
})

describe("numericField check", () => {
  it("accepts empty digits and values inside the limits", () => {
    expect(numericField("weightKg", METRIC_UNITS).check("")).toBeNull()
    expect(numericField("weightKg", METRIC_UNITS).check("200")).toBeNull()
    expect(numericField("weightKg", METRIC_UNITS).check("3000")).toBeNull()
  })

  it("fails with the limit in the account's units", () => {
    expect(numericField("weightKg", METRIC_UNITS).check("199")).toEqual({
      code: "range",
      max: 300,
      min: 20,
      unit: "kg",
    })
    expect(numericField("weightKg", IMPERIAL).check("440")).toEqual({
      code: "range",
      max: 661.3,
      min: 44.1,
      unit: "lb",
    })
    expect(numericField("waistCm", IMPERIAL).check("100")).toMatchObject({
      code: "range",
      unit: "in",
    })
    expect(numericField("sleepHours", METRIC_UNITS).check("241")).toMatchObject(
      { code: "range", max: 24, min: 0 },
    )
  })

  it("leaves the tolerance to the domain", () => {
    expect(numericField("toleranceKg", IMPERIAL).check("1")).toBeNull()
  })

  it("holds the weekly rate to the smallest typed step", () => {
    expect(numericField("weeklyRateKg", METRIC_UNITS).limit.min).toBe(0.01)
    expect(numericField("weeklyRateKg", IMPERIAL).limit.min).toBe(0.1)
    expect(numericField("weeklyRateKg", IMPERIAL).check("0")).toMatchObject({
      code: "range",
    })
    expect(numericField("weeklyRateKg", IMPERIAL).check("1")).toBeNull()
  })
})

describe("numericField format", () => {
  it("formats a stored value in the account's units with the language's separator", () => {
    expect(
      numericField("bodyFatPercentage", METRIC_UNITS).format(24.06, "pt-BR"),
    ).toBe("24,1")
    expect(numericField("weightKg", IMPERIAL).format(80, "en")).toBe("176.4")
    expect(numericField("weightKg", IMPERIAL).format(80, "es")).toBe("176,4")
    expect(
      numericField("restingMetabolismKcal", METRIC_UNITS).format(1650, "en"),
    ).toBe("1650")
  })

  it("is empty without a value", () => {
    expect(numericField("weightKg", METRIC_UNITS).format(null, "en")).toBe("")
  })
})
