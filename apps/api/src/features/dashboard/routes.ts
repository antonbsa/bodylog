import { Hono } from "hono"

import { MeasurementRepository } from "../../db/repositories/measurements"
import { getCurrentDateOnly, getUserSettings } from "../../http/user-settings"
import type { WeeklyDashboard } from "../../../../../contracts/dashboard"
import type { AppEnv } from "../../types"
import { getWeeklyDashboard } from "./weekly-dashboard-service"

export const dashboardRoutes = new Hono<AppEnv>()

dashboardRoutes.get("/weekly", async (c) => {
  const repository = new MeasurementRepository(c.env.DB, c.get("userId"))
  const { heightCm, timeZone } = await getUserSettings(c)
  const dashboard = await getWeeklyDashboard(repository, {
    currentDate: getCurrentDateOnly(timeZone),
    heightCm,
  })

  return c.json(dashboard satisfies WeeklyDashboard)
})
