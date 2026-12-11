import { Hono } from "hono"

import { getCurrentDateOnly, userTimeZone } from "../../http/user-settings"
import type { WeeklyDashboard } from "../../../../../contracts/dashboard"
import { compareWeeks } from "../../../../../domain/week-comparison"
import type { AppEnv } from "../../types"

export const dashboardRoutes = new Hono<AppEnv>()

dashboardRoutes.get("/weekly", async (c) => {
  const measurements = await c.get("repositories").measurements.list()
  const user = c.get("user")
  const { current, previous } = compareWeeks(measurements, {
    currentDate: getCurrentDateOnly(userTimeZone(user)),
    heightCm: user.heightCm,
  })

  return c.json({ current, previous } satisfies WeeklyDashboard)
})
