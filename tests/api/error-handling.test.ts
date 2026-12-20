import { DrizzleQueryError } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vitest"

import { InternalServerError } from "../../infra/errors"
import { app } from "../../apps/api/src/app"
import { SIGNED_IN_COOKIE } from "./test-env"

const boom = new Error("database unreachable")

const failingEnv = {
  DB: {
    prepare: () => {
      throw boom
    },
  } as unknown as D1Database,
}

const request = () =>
  app.request(
    "/api/auth/session",
    { headers: { cookie: SIGNED_IN_COOKIE } },
    failingEnv,
  )

describe("api error handling", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("logs one structured entry for an unexpected error", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})

    await request()

    expect(errorLog).toHaveBeenCalledTimes(1)
    expect(errorLog).toHaveBeenCalledWith({
      error: { name: "Error" },
      method: "GET",
      path: "/api/auth/session",
    })
  })

  it("logs a failed query's text and cause but never its bound parameters", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})
    const query = 'insert into "goals" ("start_weight") values (?)'
    const cause = Object.assign(
      new Error("UNIQUE constraint failed: goals.user_id"),
      { name: "D1_ERROR" },
    )
    const queryError = new DrizzleQueryError(query, ["83.4", "a@b.test"], cause)

    await app.request(
      "/api/auth/session",
      { headers: { cookie: SIGNED_IN_COOKIE } },
      {
        DB: {
          prepare: () => {
            throw queryError
          },
        } as unknown as D1Database,
      },
    )

    expect(errorLog).toHaveBeenCalledWith({
      error: {
        cause: "D1_ERROR: UNIQUE constraint failed: goals.user_id",
        name: "Error",
        query,
      },
      method: "GET",
      path: "/api/auth/session",
    })
    expect(JSON.stringify(errorLog.mock.calls)).not.toMatch(/83\.4|a@b\.test/)
  })

  it("keeps the 500 response body unchanged", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})

    const response = await request()

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual(new InternalServerError().toJSON())
    expect(new InternalServerError().toJSON().code).toBe("INTERNAL_ERROR")
  })

  it("logs nothing for an AppError response", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})

    const unauthorized = await app.request("/api/auth/session", {}, failingEnv)
    const notFound = await app.request("/api/x", {}, failingEnv)

    expect(unauthorized.status).toBe(401)
    expect(notFound.status).toBe(404)
    expect(errorLog).not.toHaveBeenCalled()
  })
})
