import { Hono } from "hono"

import { MeasurementRepository } from "../../db/repositories/measurements"
import { getCurrentDateOnly, userTimeZone } from "../../http/user-settings"
import type { WeeklyDashboard } from "../../../../../contracts/dashboard"
import type { AppEnv } from "../../types"
import { getWeeklyDashboard } from "./weekly-dashboard-service"

export const dashboardRoutes = new Hono<AppEnv>()

dashboardRoutes.get("/weekly", async (c) => {
  const repository = new MeasurementRepository(c.env.DB, c.get("userId"))
  const user = c.get("user")
  const dashboard = await getWeeklyDashboard(repository, {
    currentDate: getCurrentDateOnly(userTimeZone(user)),
    heightCm: user.heightCm,
  })

  return c.json(dashboard satisfies WeeklyDashboard)
})
