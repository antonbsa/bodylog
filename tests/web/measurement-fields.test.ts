import { describe, expect, it } from "vitest"

import { DEFAULT_MEASUREMENT_FIELDS } from "../../domain/measurement-fields"
import type { SessionUser } from "../../types/auth"
import type { Measurement } from "../../types/measurements"
import {
  enabledMeasurementFields,
  filterShownMetrics,
  isFieldVisible,
  isMetricShown,
  toggleMeasurementField,
  shownJoints,
  toggleTrackedJoint,
} from "../../apps/web/src/utils/measurement-fields"

const user: SessionUser = {
  displayName: "Ana",
  email: null,
  heightCm: null,
  id: "u",
  measurementFields: ["waistCm"],
  reminderTime: null,
  timeZone: null,
  trackedJoints: [],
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

describe("toggleTrackedJoint", () => {
  it("switches a joint on in catalog order, without duplicates", () => {
    expect(toggleTrackedJoint(["kneeRight"], "neck", true)).toEqual([
      "neck",
      "kneeRight",
    ])
    expect(toggleTrackedJoint(["neck"], "neck", true)).toEqual(["neck"])
  })

  it("switches a joint off", () => {
    expect(toggleTrackedJoint(["neck", "kneeRight"], "neck", false)).toEqual([
      "kneeRight",
    ])
  })
})

describe("shownJoints", () => {
  const stored = { ...record, jointPain: { kneeRight: 0, neck: 2 } }

  it("lists the tracked joints in catalog order", () => {
    expect(shownJoints(["kneeRight", "shoulderLeft"])).toEqual([
      "shoulderLeft",
      "kneeRight",
    ])
    expect(shownJoints([])).toEqual([])
  })

  it("adds the joints the stored record holds a level for, 0 included", () => {
    expect(shownJoints(["shoulderLeft"], stored)).toEqual([
      "neck",
      "shoulderLeft",
      "kneeRight",
    ])
  })

  it("does not repeat a joint that is tracked and stored", () => {
    expect(shownJoints(["neck"], stored)).toEqual(["neck", "kneeRight"])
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
