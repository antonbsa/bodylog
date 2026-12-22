import { Hono } from "hono"

import { requireApiToken } from "../../http/require-api-token"
import type { CollectorMeasurementsResponse } from "../../../../../contracts/measurements"
import type { CollectorWaterResponse } from "../../../../../contracts/water"
import type { AppEnv } from "../../types"
import { listCollectorMeasurements } from "./list-measurements"
import { listCollectorWaterTotals } from "./list-water-totals"

export const collectorRoutes = new Hono<AppEnv>()

// Guarding the route, not the prefix, keeps unknown /api/collector paths a 404.
collectorRoutes.get("/measurements", requireApiToken, async (c) => {
  const body = await listCollectorMeasurements(
    c.get("repositories").measurements,
    c.get("user").heightCm,
    {
      from: c.req.query("from") ?? null,
      to: c.req.query("to") ?? null,
    },
  )

  return c.json(body satisfies CollectorMeasurementsResponse)
})

collectorRoutes.get("/water", requireApiToken, async (c) => {
  const body = await listCollectorWaterTotals(c.get("repositories").waterLogs, {
    from: c.req.query("from") ?? null,
    to: c.req.query("to") ?? null,
  })

  return c.json(body satisfies CollectorWaterResponse)
})
