import { Hono } from "hono"

import * as z from "zod"

import type { SessionResponse } from "../../../contracts/auth"
import { app, handleAppError, handleNotFound } from "./app"
import { MeasurementRepository } from "./db/repositories/measurements"
import { UserRepository } from "./db/repositories/users"
import { startSession } from "./features/auth/session"
import { DateOnly, MeasurementInput } from "../../../contracts/measurements"
import { createValidationError, parseInput } from "./http/request-validation"
import type { AppEnv, CreateMeasurementInput } from "./types"

/** Worker entry for `wrangler dev --env e2e` only: the app plus a route that seeds a fresh user, so preview and production bundles never contain it. */
const e2eApp = new Hono<AppEnv>()

e2eApp.onError(handleAppError)
e2eApp.notFound(handleNotFound)

e2eApp.post("/api/test/session", async (c) => {
  // Every item is validated before any write, so invalid input leaves no user behind.
  const measurements = parseSeedMeasurements(
    await c.req.json().catch(() => null),
  )
  const user = await new UserRepository(c.env.DB).upsertFromProfile(
    {
      displayName: "E2E",
      email: null,
      provider: "e2e",
      providerUserId: crypto.randomUUID(),
    },
    "pt-BR",
  )
  const repository = new MeasurementRepository(c.env.DB, user.id)

  for (const measurement of measurements) {
    await repository.create(measurement)
  }

  await startSession(c, user.id)

  return c.json({ user } satisfies SessionResponse)
})

e2eApp.route("/", app)

const SeedBody = z.object({ measurements: z.array(z.unknown()).default([]) })
const SeedDate = z.object({ date: DateOnly })

/** The optional `measurements` of the body, each a date plus a `PUT /api/measurements/by-date/:date` body, on distinct dates. */
function parseSeedMeasurements(body: unknown): CreateMeasurementInput[] {
  const { measurements: raw } = parseInput(
    SeedBody,
    body,
    "INVALID_MEASUREMENT_INPUT",
  )
  // The date is checked before the rest of its item, so a bad date reports INVALID_DATE.
  const measurements = raw.map((item): CreateMeasurementInput => {
    const { date } = parseInput(SeedDate, item, "INVALID_DATE")

    return {
      date,
      ...parseInput(MeasurementInput, item, "INVALID_MEASUREMENT_INPUT"),
    }
  })

  if (
    new Set(measurements.map(({ date }) => date)).size < measurements.length
  ) {
    throw createValidationError("INVALID_MEASUREMENT_INPUT")
  }

  return measurements
}

export default e2eApp
