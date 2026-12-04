import { describe, expect, it } from "vitest"

import { DEFAULT_MEASUREMENT_FIELDS } from "../../domain/measurement-fields"
import type { SessionUser } from "../../types/auth"
import type { Measurement } from "../../types/measurements"
import {
  enabledMeasurementFields,
  isFieldVisible,
  toggleMeasurementField,
} from "../../apps/web/src/utils/measurement-fields"

const user: SessionUser = {
  displayName: "Ana",
  email: null,
  heightCm: null,
  id: "u",
  measurementFields: ["waistCm"],
  reminderTime: null,
  timeZone: null,
}

const record: Measurement = {
  bodyFatPercentage: 15,
  createdAt: "t",
  date: "2026-06-10",
  disposition: null,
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
