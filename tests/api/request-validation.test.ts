import { describe, expect, it } from "vitest"

import {
  parseMeasurementInput,
  parseProfileInput,
} from "../../apps/api/src/http/request-validation"
import { isDateOnly } from "../../domain/date"

describe("isDateOnly", () => {
  it.each(["2026-02-28", "2024-02-29"])("accepts %s", (value) => {
    expect(isDateOnly(value)).toBe(true)
  })

  it.each([
    "2026-02-29",
    "2026-02-31",
    "2026-13-01",
    "2026-00-10",
    "2026-06-00",
    "11/06/2026",
  ])("rejects %s", (value) => {
    expect(isDateOnly(value)).toBe(false)
  })
})

describe("parseProfileInput trackedJoints", () => {
  it("accepts a list of joint keys, alone or with other fields", () => {
    expect(parseProfileInput({ trackedJoints: ["kneeRight", "neck"] })).toEqual(
      {
        trackedJoints: ["kneeRight", "neck"],
      },
    )
    expect(parseProfileInput({ heightCm: 170, trackedJoints: [] })).toEqual({
      heightCm: 170,
      trackedJoints: [],
    })
  })

  it.each([
    ["an unknown key", ["elbow"]],
    ["a non-string", [1]],
    ["a non-array", "neck"],
    ["null", null],
  ])("rejects %s", (_, trackedJoints) => {
    expect(parseProfileInput({ trackedJoints })).toBeNull()
  })
})

describe("parseProfileInput measurementFields", () => {
  it("accepts a list of optional field keys, alone or with other fields", () => {
    expect(
      parseProfileInput({ measurementFields: ["waistCm", "notes"] }),
    ).toEqual({ measurementFields: ["waistCm", "notes"] })
    expect(parseProfileInput({ heightCm: 170, measurementFields: [] })).toEqual(
      { heightCm: 170, measurementFields: [] },
    )
  })

  it.each([
    ["weight", ["weightKg"]],
    ["an unknown key", ["bmi"]],
    ["a non-string", [1]],
    ["a non-array", "notes"],
    ["null", null],
  ])("rejects %s", (_, measurementFields) => {
    expect(parseProfileInput({ measurementFields })).toBeNull()
  })
})

describe("parseMeasurementInput jointPain", () => {
  const parse = (jointPain: unknown) =>
    parseMeasurementInput({ weightKg: 72, jointPain })
  const invalid = { code: "INVALID_MEASUREMENT_INPUT", valid: false }

  it("accepts a map of catalog joints to integer levels 0 to 5", () => {
    expect(parse({ kneeRight: 2, lowerBack: 0, neck: 5 })).toMatchObject({
      measurement: { jointPain: { kneeRight: 2, lowerBack: 0, neck: 5 } },
      valid: true,
    })
  })

  it("drops null entries and treats an omitted or null map as empty", () => {
    expect(parse({ kneeRight: null, neck: 1 })).toMatchObject({
      measurement: { jointPain: { neck: 1 } },
      valid: true,
    })

    for (const value of [undefined, null, {}]) {
      expect(parse(value)).toMatchObject({
        measurement: { jointPain: {} },
        valid: true,
      })
    }
  })

  it.each([
    ["an unknown joint", { elbow: 1 }],
    ["an inherited key", { toString: 1 }],
    ["a level above 5", { neck: 6 }],
    ["a negative level", { neck: -1 }],
    ["a fractional level", { neck: 2.5 }],
    ["a string level", { neck: "2" }],
    ["a boolean level", { neck: true }],
    ["a list", [{ joint: "neck", level: 1 }]],
    ["a string", "neck"],
  ])("rejects %s", (_name, value) => {
    expect(parse(value)).toEqual(invalid)
  })
})

describe("parseMeasurementInput flags", () => {
  const parse = (extra: Record<string, unknown>) =>
    parseMeasurementInput({ weightKg: 72, ...extra })

  it.each(["offProtocol", "sick"])("accepts true for %s", (flag) => {
    expect(parse({ [flag]: true })).toMatchObject({
      measurement: { [flag]: true },
      valid: true,
    })
  })

  it.each([false, null, undefined])("turns %s into an unset flag", (value) => {
    expect(parse({ offProtocol: value, sick: value })).toMatchObject({
      measurement: { offProtocol: null, sick: null },
      valid: true,
    })
  })

  it.each(["offProtocol", "sick"])(
    "rejects strings and numbers for %s",
    (flag) => {
      for (const value of ["true", "sim", "", 1, 0]) {
        expect(parse({ [flag]: value })).toEqual({
          code: "INVALID_MEASUREMENT_INPUT",
          valid: false,
        })
      }
    },
  )

  it("leaves the flags unset when omitted", () => {
    expect(parse({})).toMatchObject({
      measurement: { offProtocol: null, sick: null },
      valid: true,
    })
  })
})
