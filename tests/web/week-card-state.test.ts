import { describe, expect, it } from "vitest"

import { getWeekCardState } from "../../apps/web/src/routes/home/lib/week-card-state"
import type { WeeklyDashboard } from "../../contracts/dashboard"

const dashboard = { current: {}, previous: {} } as unknown as WeeklyDashboard

describe("getWeekCardState", () => {
  it("is loading without a dashboard or an error", () => {
    expect(getWeekCardState(null, null)).toEqual({ status: "loading" })
  })

  it("is an error with a message and no dashboard", () => {
    expect(getWeekCardState(null, "Failed")).toEqual({
      message: "Failed",
      status: "error",
    })
  })

  it("is ready with a dashboard", () => {
    expect(getWeekCardState(dashboard, null)).toEqual({
      dashboard,
      status: "ready",
    })
  })

  it("stays ready when a refetch failed but the dashboard is still there", () => {
    expect(getWeekCardState(dashboard, "Failed").status).toBe("ready")
  })
})
