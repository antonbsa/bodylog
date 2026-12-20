import { describe, expect, it } from "vitest"

import { DEFAULT_MEASUREMENT_FIELDS } from "../../domain/measurement-fields"
import type { SessionUser } from "../../contracts/auth"
import type { Measurement } from "../../contracts/measurements"
import {
  enabledMeasurementFields,
  filterShownMetrics,
  isFieldVisible,
  isMetricShown,
  toggleMeasurementField,
} from "../../apps/web/src/lib/measurement-fields"

const user: SessionUser = {
  displayName: "Ana",
  email: null,
  heightCm: null,
  id: "u",
  measurementFields: ["waistCm"],
  language: "pt-BR",
  weightUnit: "kg",
  lengthUnit: "cm",
  waterEnabled: false,
  waterTargetMl: null,
  waterStopTime: null,
  reminderTime: null,
  timeZone: null,
}

const record: Measurement = {
  bodyFatPercentage: 15,
  createdAt: "t",
  date: "2026-06-10",
  disposition: null,
  energy: null,
  alcohol: null,
  offProtocol: null,
  sick: null,
  jointPain: {},
  id: "m",
  musclePercentage: null,
  notes: null,
  restingMetabolismKcal: null,
  sleepHours: null,
  updatedAt: "t",
  waistCm: null,
  weightKg: 72,
}

describe("enabledMeasurementFields", () => {
  it("returns the account's list", () => {
    expect(enabledMeasurementFields(user)).toEqual(["waistCm"])
  })

  it("returns the default set while the user isn't loaded", () => {
    expect(enabledMeasurementFields(null)).toEqual(DEFAULT_MEASUREMENT_FIELDS)
    expect(enabledMeasurementFields(undefined)).toEqual(
      DEFAULT_MEASUREMENT_FIELDS,
    )
  })
})

describe("isFieldVisible", () => {
  const enabled = ["waistCm"] as const

  it("shows an enabled field and hides the others", () => {
    expect(isFieldVisible(enabled, "waistCm")).toBe(true)
    expect(isFieldVisible(enabled, "bodyFatPercentage")).toBe(false)
  })

  it("shows a hidden field whose stored record holds a value", () => {
    expect(isFieldVisible(enabled, "bodyFatPercentage", record)).toBe(true)
  })

  it("shows a hidden body-state field whose stored value is set, including a scale at 0 and a true flag", () => {
    expect(isFieldVisible(enabled, "alcohol", { ...record, alcohol: 0 })).toBe(
      true,
    )
    expect(
      isFieldVisible(enabled, "offProtocol", { ...record, offProtocol: true }),
    ).toBe(true)
    expect(isFieldVisible(enabled, "sick", record)).toBe(false)
    expect(isFieldVisible(enabled, "energy", record)).toBe(false)
  })

  it("keeps the body-state fields out of the default set", () => {
    for (const field of ["energy", "alcohol", "offProtocol", "sick"] as const) {
      expect(isFieldVisible(DEFAULT_MEASUREMENT_FIELDS, field)).toBe(false)
    }
  })

  it("hides a hidden field whose stored value is null", () => {
    expect(isFieldVisible(enabled, "musclePercentage", record)).toBe(false)
    expect(isFieldVisible(enabled, "bodyFatPercentage", null)).toBe(false)
  })
})

describe("toggleMeasurementField", () => {
  it("switches a field off", () => {
    expect(
      toggleMeasurementField(
        DEFAULT_MEASUREMENT_FIELDS,
        "bodyFatPercentage",
        false,
      ),
    ).toEqual(DEFAULT_MEASUREMENT_FIELDS.slice(1))
  })

  it("switches a field on in canonical order", () => {
    expect(
      toggleMeasurementField(["notes", "waistCm"], "bodyFatPercentage", true),
    ).toEqual(["bodyFatPercentage", "waistCm", "notes"])
  })
})

describe("isFieldVisible jointPain", () => {
  it("shows the field when enabled, or when the stored record holds a joint", () => {
    expect(isFieldVisible(["jointPain"], "jointPain")).toBe(true)
    expect(isFieldVisible([], "jointPain", record)).toBe(false)
    expect(
      isFieldVisible([], "jointPain", { ...record, jointPain: { neck: 2 } }),
    ).toBe(true)
  })
})

describe("isMetricShown and filterShownMetrics", () => {
  const metrics = [
    { key: "weightKg" },
    { key: "bodyFatPercentage" },
    { key: "waistCm" },
    { key: "sleepHours" },
  ]

  it("always keeps weight and keeps the enabled metrics in order", () => {
    expect(filterShownMetrics(metrics, ["sleepHours", "waistCm"])).toEqual([
      { key: "weightKg" },
      { key: "waistCm" },
      { key: "sleepHours" },
    ])
  })

  it("keeps only weight when nothing is enabled", () => {
    expect(filterShownMetrics(metrics, [])).toEqual([{ key: "weightKg" }])
    expect(isMetricShown([], "weightKg")).toBe(true)
    expect(isMetricShown([], "bodyFatPercentage")).toBe(false)
  })

  it("shows every metric with the default set", () => {
    expect(filterShownMetrics(metrics, DEFAULT_MEASUREMENT_FIELDS)).toEqual(
      metrics,
    )
  })
})
