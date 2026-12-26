import { describe, expect, it } from "vitest"

import { getTrendsState } from "../../apps/web/src/routes/trends/lib/trends-state"

describe("getTrendsState", () => {
  it("is loading while there are no points and no error", () => {
    expect(getTrendsState({ hasPoints: false, isError: false })).toBe("loading")
  })

  it("is an error when the load failed without points", () => {
    expect(getTrendsState({ hasPoints: false, isError: true })).toBe("error")
  })

  it("keeps the data when a refetch failed", () => {
    expect(getTrendsState({ hasPoints: true, isError: true })).toBe("ready")
  })
})
