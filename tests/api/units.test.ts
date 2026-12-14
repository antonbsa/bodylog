import { describe, expect, it } from "vitest"

import { HEIGHT_CM_LIMIT, MEASUREMENT_LIMITS } from "../../domain/measurement"
import {
  cmToFeetInches,
  feetInchesToCm,
  heightLimitFeetInches,
  lengthFromCm,
  lengthLimit,
  lengthToCm,
  weightFromKg,
  weightLimit,
  weightToKg,
} from "../../domain/units"

describe("weight conversion", () => {
  it("keeps kilograms as they are", () => {
    expect(weightFromKg(81.87, "kg")).toBe(81.87)
    expect(weightToKg(81.87, "kg")).toBe(81.87)
  })

  it("converts lb to kg rounded to 2 decimals", () => {
    expect(weightToKg(180.5, "lb")).toBe(81.87)
    expect(weightToKg(100, "lb")).toBe(45.36)
  })

  it("shows lb with 1 decimal", () => {
    expect(weightFromKg(81.87, "lb")).toBe(180.5)
    expect(weightFromKg(70, "lb")).toBe(154.3)
  })

  it("reads back every 0.1 lb value unchanged after storing it in kg", () => {
    for (let tenths = 441; tenths <= 6613; tenths += 1) {
      const lb = tenths / 10

      expect(weightFromKg(weightToKg(lb, "lb"), "lb")).toBe(lb)
    }
  })
})

describe("length conversion", () => {
  it("converts in to cm rounded to 2 decimals and back to 1 decimal", () => {
    expect(lengthToCm(32.5, "in")).toBe(82.55)
    expect(lengthFromCm(82.55, "in")).toBe(32.5)
    expect(lengthToCm(80, "cm")).toBe(80)
    expect(lengthFromCm(80, "cm")).toBe(80)
  })

  it("reads back every 0.1 in value unchanged after storing it in cm", () => {
    for (let tenths = 119; tenths <= 984; tenths += 1) {
      const inches = tenths / 10

      expect(lengthFromCm(lengthToCm(inches, "in"), "in")).toBe(inches)
    }
  })
})

describe("height in feet and inches", () => {
  it("converts to whole cm", () => {
    expect(feetInchesToCm(5, 9)).toBe(175)
    expect(feetInchesToCm(6, 0)).toBe(183)
  })

  it("splits cm into feet and whole inches", () => {
    expect(cmToFeetInches(175)).toEqual({ feet: 5, inches: 9 })
    expect(cmToFeetInches(183)).toEqual({ feet: 6, inches: 0 })
  })

  it("reads back every whole-inch height unchanged", () => {
    for (let total = 20; total <= 98; total += 1) {
      const height = { feet: Math.floor(total / 12), inches: total % 12 }

      expect(
        cmToFeetInches(feetInchesToCm(height.feet, height.inches)),
      ).toEqual(height)
    }
  })
})

describe("limits in the account's units", () => {
  it("keeps the metric limits", () => {
    expect(weightLimit("weightKg", "kg")).toEqual(MEASUREMENT_LIMITS.weightKg)
    expect(lengthLimit("waistCm", "cm")).toEqual(MEASUREMENT_LIMITS.waistCm)
  })

  it("narrows the converted limits so every value inside them stores within the kg limits", () => {
    expect(weightLimit("weightKg", "lb")).toEqual({ max: 661.3, min: 44.1 })
    expect(lengthLimit("waistCm", "in")).toEqual({ max: 98.4, min: 11.9 })

    const { max, min } = weightLimit("weightKg", "lb")

    expect(weightToKg(min, "lb")).toBeGreaterThanOrEqual(
      MEASUREMENT_LIMITS.weightKg.min,
    )
    expect(weightToKg(max, "lb")).toBeLessThanOrEqual(
      MEASUREMENT_LIMITS.weightKg.max,
    )
  })

  it("converts the height limit to feet and inches", () => {
    expect(heightLimitFeetInches()).toEqual({
      max: { feet: 8, inches: 2 },
      min: { feet: 1, inches: 8 },
    })
    expect(feetInchesToCm(1, 8)).toBeGreaterThanOrEqual(HEIGHT_CM_LIMIT.min)
    expect(feetInchesToCm(8, 2)).toBeLessThanOrEqual(HEIGHT_CM_LIMIT.max)
  })
})
