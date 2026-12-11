import { Hono } from "hono"

import { getCurrentDateOnly, userTimeZone } from "../../http/user-settings"
import type { WeeklyDashboard } from "../../../../../contracts/dashboard"
import type { AppEnv } from "../../types"
import { getWeeklyDashboard } from "./weekly-dashboard-service"

export const dashboardRoutes = new Hono<AppEnv>()

dashboardRoutes.get("/weekly", async (c) => {
  const repository = c.get("repositories").measurements
  const user = c.get("user")
  const dashboard = await getWeeklyDashboard(repository, {
    currentDate: getCurrentDateOnly(userTimeZone(user)),
    heightCm: user.heightCm,
  })

  return c.json(dashboard satisfies WeeklyDashboard)
})
