import { Hono } from "hono"

import type { OkResponse } from "../../../../../contracts/http"
import {
  WaterContainerInput,
  WaterContainerUpdate,
  type WaterContainerListResponse,
  type WaterContainerResponse,
  type WaterLogResponse,
  type WaterTodayResponse,
} from "../../../../../contracts/water"
import { parseBody } from "../../http/request-validation"
import type { AppEnv } from "../../types"
import {
  createContainer,
  deleteContainer,
  makeDefaultContainer,
  updateContainer,
} from "./containers"
import { deleteWaterLog, putWaterLog, readToday } from "./logs"

export const waterRoutes = new Hono<AppEnv>()

waterRoutes.get("/containers", async (c) => {
  const items = await c.get("repositories").waterContainers.list()

  return c.json({ items } satisfies WaterContainerListResponse)
})

waterRoutes.post("/containers", async (c) => {
  const input = await parseBody(
    c,
    WaterContainerInput,
    "INVALID_WATER_CONTAINER",
  )
  const container = await createContainer(
    c.get("repositories").waterContainers,
    input,
  )

  return c.json({ container } satisfies WaterContainerResponse, 201)
})

waterRoutes.patch("/containers/:id", async (c) => {
  const update = await parseBody(
    c,
    WaterContainerUpdate,
    "INVALID_WATER_CONTAINER",
  )
  const container = await updateContainer(
    c.get("repositories").waterContainers,
    c.req.param("id"),
    update,
  )

  return c.json({ container } satisfies WaterContainerResponse)
})

waterRoutes.put("/containers/:id/default", async (c) => {
  await makeDefaultContainer(
    c.get("repositories").waterContainers,
    c.req.param("id"),
  )

  return c.json({ ok: true } satisfies OkResponse)
})

waterRoutes.delete("/containers/:id", async (c) => {
  await deleteContainer(
    c.get("repositories").waterContainers,
    c.req.param("id"),
  )

  return c.json({ ok: true } satisfies OkResponse)
})

waterRoutes.put("/logs/:id", async (c) => {
  const log = await putWaterLog(
    c.get("repositories").waterLogs,
    c.get("user"),
    c.req.param("id"),
    await c.req.json().catch(() => null),
  )

  return c.json({ log } satisfies WaterLogResponse)
})

waterRoutes.delete("/logs/:id", async (c) => {
  await deleteWaterLog(c.get("repositories").waterLogs, c.req.param("id"))

  return c.json({ ok: true } satisfies OkResponse)
})

waterRoutes.get("/today", async (c) => {
  const body = await readToday(c.get("repositories").waterLogs, c.get("user"))

  return c.json(body satisfies WaterTodayResponse)
})
