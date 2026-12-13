import { describe, expect, it } from "vitest"

import {
  formatDisplayNumber,
  formatFixed,
  formatInputNumber,
  formatPreciseDisplayNumber,
  getDecimalSeparator,
  parseDecimalInput,
} from "../../apps/web/src/lib/number-format"

describe("number formatting per language", () => {
  it("uses the decimal separator and grouping of each language", () => {
    expect(formatFixed("en", 1234.5, 1)).toBe("1,234.5")
    expect(formatFixed("pt-BR", 1234.5, 1)).toBe("1.234,5")
    expect(formatFixed("es", 72.4, 1)).toBe("72,4")
    expect(formatFixed("en", 72, 1)).toBe("72.0")
  })

  it("limits display numbers to one and two fraction digits", () => {
    expect(formatDisplayNumber("en", 172.46)).toBe("172.5")
    expect(formatDisplayNumber("pt-BR", 172)).toBe("172")
    expect(formatPreciseDisplayNumber("pt-BR", 0.256)).toBe("0,26")
    expect(formatPreciseDisplayNumber("en", 0.256)).toBe("0.26")
  })

  it.each([
    ["en", "."],
    ["pt-BR", ","],
    ["es", ","],
  ] as const)("names the decimal separator of %s", (language, separator) => {
    expect(getDecimalSeparator(language)).toBe(separator)
  })
})

describe("typed numbers per language", () => {
  it("writes an input number with the language's separator and no grouping", () => {
    expect(formatInputNumber("en", 72.4)).toBe("72.4")
    expect(formatInputNumber("pt-BR", 1234.5)).toBe("1234,5")
    expect(formatInputNumber("es", null)).toBe("")
  })

  it("reads a number in the language's own notation", () => {
    expect(parseDecimalInput("en", " 72.4 ")).toBe(72.4)
    expect(parseDecimalInput("pt-BR", "72,4")).toBe(72.4)
    expect(parseDecimalInput("es", "72,4")).toBe(72.4)
  })

  it("rejects the other notation and non-numbers", () => {
    expect(parseDecimalInput("en", "72,4")).toBeUndefined()
    expect(parseDecimalInput("pt-BR", "abc")).toBeUndefined()
    expect(parseDecimalInput("pt-BR", "  ")).toBeUndefined()
  })
})
