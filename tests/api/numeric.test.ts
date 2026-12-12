import { describe, expect, it } from "vitest"

import { average } from "../../domain/numeric"

describe("average", () => {
  it("is null when there are no values", () => {
    expect(average([])).toBeNull()
  })

  it("is the mean of the values", () => {
    expect(average([70, 71, 72])).toBe(71)
  })

  it("rounds the mean to 2 decimals", () => {
    expect(average([70, 70, 71])).toBe(70.33)
    expect(average([70.1, 70.1, 70.2])).toBe(70.13)
  })
})
