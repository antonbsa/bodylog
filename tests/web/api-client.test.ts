import { afterEach, describe, expect, it, vi } from "vitest"

import { request } from "../../apps/web/src/api/client"
import { ApiError } from "../../infra/errors"

const fallback = {
  action: "Tente novamente.",
  message: "Não foi possível concluir.",
}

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

  it("throws the fallback error when the error body is not JSON", async () => {
    stubFetch(new Response("<html>bad gateway</html>", { status: 502 }))

    const error = await request("/api/things", undefined, fallback).catch(
      (caught: unknown) => caught,
    )

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      action: fallback.action,
      message: fallback.message,
      name: "InternalServerError",
      statusCode: 500,
    })
  })

  it("sends the call through api() with no-store caching and the given method and body", async () => {
    const fetchMock = stubFetch(Response.json({ ok: true }))

    await request(
      "/api/things",
      {
        body: JSON.stringify({ name: "x" }),
        headers: { "content-type": "application/json" },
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
})
