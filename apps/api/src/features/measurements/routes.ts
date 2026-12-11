import { Hono } from "hono"

import { isDateOnly } from "../../../../../domain/date"
import { calculateDerivedValues } from "../../../../../domain/measurement"
import { MeasurementRepository } from "../../db/repositories/measurements"
import {
  createNotFoundError,
  createValidationError,
  parseBody,
  parseQuery,
} from "../../http/request-validation"
import { getUserSettings } from "../../http/user-settings"
import {
  MeasurementInput,
  MeasurementListQuery,
} from "../../../../../contracts/measurements"
import type { OkResponse } from "../../../../../contracts/http"
import type {
  MeasurementListResponse,
  MeasurementLookup,
  MeasurementSaveResponse,
} from "../../../../../contracts/measurements"
import type { AppEnv } from "../../types"

export const measurementRoutes = new Hono<AppEnv>()

measurementRoutes.get("/", async (c) => {
  const listQuery = parseQuery(
    c,
    MeasurementListQuery,
    "INVALID_MEASUREMENTS_QUERY",
  )

  const repository = new MeasurementRepository(c.env.DB, c.get("userId"))
  const measurements = await repository.list(listQuery)
  const { heightCm } = await getUserSettings(c)

  return c.json({
    items: measurements.map((measurement) => ({
      ...measurement,
      derived: calculateDerivedValues(measurement, heightCm),
    })),
  } satisfies MeasurementListResponse)
})

measurementRoutes.get("/by-date/:date", async (c) => {
  const date = c.req.param("date")

  if (!isDateOnly(date)) {
    throw createValidationError("INVALID_DATE")
  }

  const repository = new MeasurementRepository(c.env.DB, c.get("userId"))
  const measurement = await repository.getByDate(date)

  if (!measurement) {
    throw createNotFoundError("MEASUREMENT_NOT_FOUND")
  }

  return c.json({
    item: measurement,
    heightCm: (await getUserSettings(c)).heightCm,
  } satisfies MeasurementLookup)
})

measurementRoutes.put("/by-date/:date", async (c) => {
  const date = c.req.param("date")

  if (!isDateOnly(date)) {
    throw createValidationError("INVALID_DATE")
  }

  const input = await parseBody(
    c,
    MeasurementInput,
    "INVALID_MEASUREMENT_INPUT",
  )

  const repository = new MeasurementRepository(c.env.DB, c.get("userId"))
  const existingMeasurement = await repository.getByDate(date)
  const saved = existingMeasurement
    ? await repository.updateByDate(date, input)
    : await repository.create({
        date,
        ...input,
      })

  // Null only when the row vanishes between the lookup and the update.
  if (!saved) {
    throw createNotFoundError("MEASUREMENT_NOT_FOUND")
  }

  return c.json({ item: saved } satisfies MeasurementSaveResponse)
})

measurementRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id")

  if (!id) {
    throw createValidationError("INVALID_MEASUREMENT_ID")
  }

  const repository = new MeasurementRepository(c.env.DB, c.get("userId"))
  const deleted = await repository.delete(id)

  if (!deleted) {
    throw createNotFoundError("MEASUREMENT_NOT_FOUND")
  }

  return c.json({ ok: true } satisfies OkResponse)
})
