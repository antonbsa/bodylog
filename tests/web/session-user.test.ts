import { afterEach, describe, expect, it, vi } from "vitest"

import {
  getSessionUser,
  isConfirmedSessionUser,
} from "../../apps/web/src/api/auth"
import { ApiError } from "../../infra/errors"

const user = { id: "u1", displayName: "Ana" }

function stubFetch(result: Response | Error) {
  vi.stubGlobal(
    "fetch",
    result instanceof Error
      ? vi.fn().mockRejectedValue(result)
      : vi.fn().mockResolvedValue(result),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("getSessionUser", () => {
  it("returns the user of a live session", async () => {
    stubFetch(Response.json({ user }))

    await expect(getSessionUser()).resolves.toEqual(user)
  })

  it("returns null for 401, the only answer that ends the session", async () => {
    stubFetch(new Response(null, { status: 401 }))

    await expect(getSessionUser()).resolves.toBeNull()
  })

  it("throws on a network error, so the app keeps the stored user", async () => {
    stubFetch(new TypeError("Failed to fetch"))

    await expect(getSessionUser()).rejects.toBeInstanceOf(TypeError)
  })

  it.each([500, 502, 503])("throws on a %i answer", async (status) => {
    stubFetch(new Response(null, { status }))

    await expect(getSessionUser()).rejects.toBeInstanceOf(ApiError)
  })
})

describe("isConfirmedSessionUser", () => {
  it("holds only for the user the server last named, and survives a check that got no answer", async () => {
    stubFetch(new Response(null, { status: 401 }))
    await getSessionUser()
    expect(isConfirmedSessionUser("u1")).toBe(false)

    stubFetch(Response.json({ user }))
    await getSessionUser()
    expect(isConfirmedSessionUser("u1")).toBe(true)
    expect(isConfirmedSessionUser("u2")).toBe(false)

    stubFetch(new TypeError("Failed to fetch"))
    await getSessionUser().catch(() => undefined)
    expect(isConfirmedSessionUser("u1")).toBe(true)

    stubFetch(new Response(null, { status: 401 }))
    await getSessionUser()
    expect(isConfirmedSessionUser("u1")).toBe(false)
  })
})
