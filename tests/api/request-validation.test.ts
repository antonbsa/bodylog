import { describe, expect, it } from "vitest"

import { UpdateProfileRequest } from "../../contracts/auth"
import { MeasurementInput } from "../../contracts/measurements"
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

describe("UpdateProfileRequest measurementFields", () => {
  it("accepts a list of optional field keys, alone or with other fields", () => {
    expect(
      UpdateProfileRequest.safeParse({
        measurementFields: ["waistCm", "notes"],
      }),
    ).toMatchObject({
      data: { measurementFields: ["waistCm", "notes"] },
      success: true,
    })
    expect(
      UpdateProfileRequest.safeParse({ heightCm: 170, measurementFields: [] }),
    ).toMatchObject({
      data: { heightCm: 170, measurementFields: [] },
      success: true,
    })
  })

  it.each([
    ["weight", ["weightKg"]],
    ["an unknown key", ["bmi"]],
    ["a non-string", [1]],
    ["a non-array", "notes"],
    ["null", null],
  ])("rejects %s", (_, measurementFields) => {
    expect(UpdateProfileRequest.safeParse({ measurementFields }).success).toBe(
      false,
    )
  })
})

describe("MeasurementInput jointPain", () => {
  const parse = (jointPain: unknown) =>
    MeasurementInput.safeParse({ weightKg: 72, jointPain })

  it("accepts a map of catalog joints to integer levels 1 to 5", () => {
    expect(parse({ kneeRight: 2, lowerBack: 1, neck: 5 })).toMatchObject({
      data: { jointPain: { kneeRight: 2, lowerBack: 1, neck: 5 } },
      success: true,
    })
  })

  it("drops null entries and treats an omitted or null map as empty", () => {
    expect(parse({ kneeRight: null, neck: 1 })).toMatchObject({
      data: { jointPain: { neck: 1 } },
      success: true,
    })

    for (const value of [undefined, null, {}]) {
      expect(parse(value)).toMatchObject({
        data: { jointPain: {} },
        success: true,
      })
    }
  })

  it.each([
    ["an unknown joint", { elbow: 1 }],
    ["an inherited key", { toString: 1 }],
    ["an own __proto__ key", JSON.parse('{"__proto__":1}')],
    ["a level above 5", { neck: 6 }],
    ["level 0", { neck: 0 }],
    ["a negative level", { neck: -1 }],
    ["a fractional level", { neck: 2.5 }],
    ["a string level", { neck: "2" }],
    ["a boolean level", { neck: true }],
    ["a list", [{ joint: "neck", level: 1 }]],
    ["a string", "neck"],
  ])("rejects %s", (_name, value) => {
    expect(parse(value).success).toBe(false)
  })
})

describe("MeasurementInput flags", () => {
  const parse = (extra: Record<string, unknown>) =>
    MeasurementInput.safeParse({ weightKg: 72, ...extra })

  it.each(["offProtocol", "sick"])("accepts true for %s", (flag) => {
    expect(parse({ [flag]: true })).toMatchObject({
      data: { [flag]: true },
      success: true,
    })
  })

  it.each([false, null, undefined])("turns %s into an unset flag", (value) => {
    expect(parse({ offProtocol: value, sick: value })).toMatchObject({
      data: { offProtocol: null, sick: null },
      success: true,
    })
  })

  it.each(["offProtocol", "sick"])(
    "rejects strings and numbers for %s",
    (flag) => {
      for (const value of ["true", "sim", "", 1, 0]) {
        expect(parse({ [flag]: value }).success).toBe(false)
      }
    },
  )

  it("leaves the flags unset when omitted", () => {
    expect(parse({})).toMatchObject({
      data: { offProtocol: null, sick: null },
      success: true,
    })
  })
})
