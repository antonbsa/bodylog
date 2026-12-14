import { describe, expect, it } from "vitest"

import { translate, type Translate } from "../../apps/web/src/lib/language"
import {
  buildMeasurementInput,
  deriveFromForm,
  formFromMeasurement,
  numericFieldConfig,
  validateField,
  validateForm,
  EMPTY_FORM,
  type FormValues,
} from "../../apps/web/src/lib/measurement-form"
import {
  METRIC_UNITS,
  fromDisplayValue,
  toDisplayValue,
  unitOfMetric,
  unitsOf,
  type Units,
} from "../../apps/web/src/lib/units"
import { withAccountUnits } from "../../apps/web/src/lib/metric-catalog"
import type { Measurement } from "../../contracts/measurements"

const IMPERIAL: Units = { length: "in", weight: "lb" }
const t: Translate = (key, params) => translate("pt-BR", key, params)

function formWith(digits: Partial<FormValues["digits"]>): FormValues {
  return { ...EMPTY_FORM, digits: { ...EMPTY_FORM.digits, ...digits } }
}

const stored: Measurement = {
  alcohol: null,
  bodyFatPercentage: 20,
  createdAt: "2026-06-09T12:00:00.000Z",
  date: "2026-06-10",
  disposition: null,
  energy: null,
  id: "stored",
  jointPain: {},
  musclePercentage: 40,
  notes: null,
  offProtocol: null,
  restingMetabolismKcal: null,
  sick: null,
  sleepHours: null,
  updatedAt: "2026-06-09T12:00:00.000Z",
  waistCm: 82.55,
  weightKg: 81.87,
}

describe("account units", () => {
  it("falls back to metric without a session user", () => {
    expect(unitsOf(null)).toEqual(METRIC_UNITS)
    expect(unitsOf({ lengthUnit: "in", weightUnit: "lb" })).toEqual(IMPERIAL)
  })

  it("converts only the weight and length metrics", () => {
    expect(toDisplayValue("weightKg", 81.87, IMPERIAL)).toBe(180.5)
    expect(toDisplayValue("bodyFatKg", 16.37, IMPERIAL)).toBe(36.1)
    expect(toDisplayValue("waistCm", 82.55, IMPERIAL)).toBe(32.5)
    expect(toDisplayValue("sleepHours", 7.5, IMPERIAL)).toBe(7.5)
    expect(fromDisplayValue("weightKg", 180.5, IMPERIAL)).toBe(81.87)
    expect(fromDisplayValue("waistCm", 32.5, IMPERIAL)).toBe(82.55)
    expect(unitOfMetric("waistCm", IMPERIAL)).toBe("in")
    expect(unitOfMetric("bodyFatPercentage", IMPERIAL)).toBeNull()
  })

  it("changes the unit labels of a catalog entry, and only for weight and length", () => {
    const entry = { changeUnit: "kg", unit: "kg" }

    expect(withAccountUnits("weightKg", entry, IMPERIAL)).toEqual({
      changeUnit: "lb",
      unit: "lb",
    })
    expect(withAccountUnits("bodyFatPercentage", entry, IMPERIAL)).toBe(entry)
  })

  it("weight and length units are independent", () => {
    const poundsAndCentimeters: Units = { length: "cm", weight: "lb" }

    expect(toDisplayValue("weightKg", 81.87, poundsAndCentimeters)).toBe(180.5)
    expect(toDisplayValue("waistCm", 82.55, poundsAndCentimeters)).toBe(82.55)
  })
})

describe("entry form in imperial units", () => {
  it("shows the stored measurement in lb and in", () => {
    const form = formFromMeasurement(stored, IMPERIAL)

    expect(form.digits.weightKg).toBe("1805")
    expect(form.digits.waistCm).toBe("325")
    expect(numericFieldConfig("weightKg", IMPERIAL).unit).toBe("lb")
    expect(numericFieldConfig("waistCm", IMPERIAL).unit).toBe("in")
    expect(numericFieldConfig("sleepHours", IMPERIAL).unit).toBe("h")
  })

  it("stores what was typed in kg and cm, and reads it back unchanged", () => {
    const input = buildMeasurementInput(
      formWith({ waistCm: "325", weightKg: "1805" }),
      IMPERIAL,
    )

    expect(input).toMatchObject({ waistCm: 82.55, weightKg: 81.87 })

    const saved = { ...stored, ...input } as Measurement

    expect(formFromMeasurement(saved, IMPERIAL).digits).toMatchObject({
      waistCm: "325",
      weightKg: "1805",
    })
  })

  it("keeps the stored value of a field left as shown, so editing a note doesn't move it", () => {
    const kgOnly = { ...stored, waistCm: 80, weightKg: 82 }
    const form = formFromMeasurement(kgOnly, IMPERIAL)

    expect(buildMeasurementInput(form, IMPERIAL, kgOnly)).toMatchObject({
      waistCm: 80,
      weightKg: 82,
    })
    expect(buildMeasurementInput(form, IMPERIAL)).toMatchObject({
      weightKg: 82.01,
    })
  })

  it("checks the limits in lb and names them in the message", () => {
    expect(
      validateField("weightKg", formWith({ weightKg: "440" }), t, IMPERIAL),
    ).toBe("Use um valor entre 44.1 e 661.3 lb.")
    expect(validateForm(formWith({ weightKg: "441" }), t, IMPERIAL)).toEqual({})
    expect(validateForm(formWith({ weightKg: "6613" }), t, IMPERIAL)).toEqual(
      {},
    )
    expect(validateForm(formWith({ weightKg: "6614" }), t, IMPERIAL)).toEqual({
      weightKg: "Use um valor entre 44.1 e 661.3 lb.",
    })
    expect(
      validateField(
        "waistCm",
        formWith({ waistCm: "118", weightKg: "1805" }),
        t,
        IMPERIAL,
      ),
    ).toBe("Use um valor entre 11.9 e 98.4 in.")
  })

  it("derives fat and muscle mass and BMI from the weight in kg", () => {
    const derived = deriveFromForm(
      formWith({
        bodyFatPercentage: "200",
        musclePercentage: "400",
        weightKg: "1805",
      }),
      180,
      IMPERIAL,
    )

    expect(derived).toEqual({ bmi: 25.27, bodyFatKg: 16.37, muscleKg: 32.75 })
  })
})
