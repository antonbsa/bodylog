import { Hono } from "hono"

import { userToday } from "../../http/user-settings"
import type { WeeklyDashboard } from "../../../../../contracts/dashboard"
import { compareWeeks } from "../../../../../domain/week-comparison"
import type { AppEnv } from "../../types"

export const dashboardRoutes = new Hono<AppEnv>()

dashboardRoutes.get("/weekly", async (c) => {
  const measurements = await c.get("repositories").measurements.list()
  const user = c.get("user")
  const { current, previous } = compareWeeks(measurements, {
    currentDate: userToday(user.timeZone),
    heightCm: user.heightCm,
  })

  return c.json({ current, previous } satisfies WeeklyDashboard)
})
