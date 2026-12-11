import { Hono } from "hono"

import { MeasurementRepository } from "../../db/repositories/measurements"
import type { TrendsResponse } from "../../../../../contracts/trends"
import type { AppEnv } from "../../types"
import { getTrends } from "./trends-service"

export const trendsRoutes = new Hono<AppEnv>()

trendsRoutes.get("/", async (c) => {
  const repository = new MeasurementRepository(c.env.DB, c.get("userId"))

  const { heightCm } = c.get("user")

  return c.json(
    (await getTrends(repository, { heightCm })) satisfies TrendsResponse,
  )
})
