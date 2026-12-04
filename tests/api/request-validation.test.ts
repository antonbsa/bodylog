import { describe, expect, it } from "vitest"

import { parseProfileInput } from "../../apps/api/src/http/request-validation"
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
