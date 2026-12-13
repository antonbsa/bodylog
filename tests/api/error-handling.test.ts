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
      message: boom.message,
      method: "GET",
      path: "/api/auth/session",
      stack: boom.stack,
    })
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
