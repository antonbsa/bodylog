import { Hono } from "hono"

import type { TrendsResponse } from "../../../../../contracts/trends"
import type { AppEnv } from "../../types"
import { getTrends } from "./trends-service"

export const trendsRoutes = new Hono<AppEnv>()

trendsRoutes.get("/", async (c) => {
  const repository = c.get("repositories").measurements

  const { heightCm } = c.get("user")

  return c.json(
    (await getTrends(repository, { heightCm })) satisfies TrendsResponse,
  )
})
