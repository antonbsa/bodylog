import { afterEach, describe, expect, it, vi } from "vitest"

import { request } from "../../apps/web/src/api/client"
import { ApiError } from "../../infra/errors"

const fallback = "SAVE_GOAL_FAILED"

function stubFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response)

  vi.stubGlobal("fetch", fetchMock)

  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("request", () => {
  it("returns the parsed JSON body of an OK response", async () => {
    stubFetch(Response.json({ items: [1, 2] }))

    await expect(request("/api/things", undefined, fallback)).resolves.toEqual({
      items: [1, 2],
    })
  })

  it("returns undefined for a 204 response", async () => {
    stubFetch(new Response(null, { status: 204 }))

    await expect(
      request("/api/things/1", { method: "DELETE" }, fallback),
    ).resolves.toBeUndefined()
  })

  it("throws the structured error the server sent", async () => {
    stubFetch(
      Response.json(
        {
          action: "Revise o nome.",
          code: "INVALID_API_TOKEN_NAME",
          message: "Nome inválido.",
          name: "ValidationError",
          params: { max: 40 },
          statusCode: 400,
        },
        { status: 400 },
      ),
    )

    const error = await request("/api/things", undefined, fallback).catch(
      (caught: unknown) => caught,
    )

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      action: "Revise o nome.",
      code: "INVALID_API_TOKEN_NAME",
      message: "Nome inválido.",
      params: { max: 40 },
      statusCode: 400,
    })
  })

  it("keeps the code of a body from a newer server, unknown here", async () => {
    stubFetch(
      Response.json(
        {
          action: "Try again.",
          code: "SOMETHING_NEW",
          message: "New failure.",
          name: "ValidationError",
          statusCode: 400,
        },
        { status: 400 },
      ),
    )

    const error = await request("/api/things", undefined, fallback).catch(
      (caught: unknown) => caught,
    )

    expect(error).toMatchObject({ code: "SOMETHING_NEW", statusCode: 400 })
  })

  it("throws the fallback error when the error body has no code", async () => {
    stubFetch(
      Response.json(
        {
          action: "Revise o nome.",
          message: "Nome inválido.",
          name: "ValidationError",
          statusCode: 400,
        },
        { status: 400 },
      ),
    )

    const error = await request("/api/things", undefined, fallback).catch(
      (caught: unknown) => caught,
    )

    expect(error).toMatchObject({ code: fallback, statusCode: 500 })
  })

  it("throws the fallback error when the error body is not JSON", async () => {
    stubFetch(new Response("<html>bad gateway</html>", { status: 502 }))

    const error = await request("/api/things", undefined, fallback).catch(
      (caught: unknown) => caught,
    )

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      code: fallback,
      name: "InternalServerError",
      statusCode: 500,
    })
  })

  it("sends the call through api() with no-store caching, the given method and `json` as the JSON body", async () => {
    const fetchMock = stubFetch(Response.json({ ok: true }))

    await request(
      "/api/things",
      {
        json: { name: "x" },
        method: "POST",
      },
      fallback,
    )

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const headers = new Headers(init.headers)

    expect(url).toBe("/api/things")
    expect(init.method).toBe("POST")
    expect(init.body).toBe(JSON.stringify({ name: "x" }))
    expect(init.cache).toBe("no-store")
    expect(headers.get("cache-control")).toBe("no-store")
    expect(headers.get("content-type")).toBe("application/json")
  })

  it("sends no body or content type without `json`", async () => {
    const fetchMock = stubFetch(Response.json({ ok: true }))

    await request("/api/things", { method: "DELETE" }, fallback)

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]

    expect(init.method).toBe("DELETE")
    expect(init.body).toBeUndefined()
    expect(new Headers(init.headers).has("content-type")).toBe(false)
  })
})
