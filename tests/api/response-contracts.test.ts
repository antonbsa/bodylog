import { describe, expect, it } from "vitest"

import { app } from "../../apps/api/src/app"
import { RESPONSE_CONTRACTS, readBody } from "./contracts"

describe("response contracts registry", () => {
  // `<prefix>/*` entries are middleware; `ALL /mcp` is a real route.
  const mountedRoutes = [
    ...new Set(
      app.routes
        .filter((route) => route.method !== "ALL" || !route.path.endsWith("/*"))
        .map((route) => `${route.method} ${route.path}`),
    ),
  ].sort()

  it("has an entry for every route of the app and no other", () => {
    expect(Object.keys(RESPONSE_CONTRACTS).sort()).toEqual(mountedRoutes)
  })
})

describe("readBody", () => {
  const json = (body: unknown, init?: ResponseInit) =>
    new Response(JSON.stringify(body), {
      headers: { "content-type": "application/json" },
      ...init,
    })

  it("returns the body that matches its contract", async () => {
    await expect(
      readBody(json({ ok: true }), "GET /api/health", 200),
    ).resolves.toEqual({ ok: true })
  })

  it("rejects a body with an extra field", async () => {
    await expect(
      readBody(json({ ok: true, extra: 1 }), "GET /api/health", 200),
    ).rejects.toThrow(/GET \/api\/health -> 200: body breaks its contract/)
  })

  it("rejects a body with a missing field", async () => {
    await expect(readBody(json({}), "GET /api/health", 200)).rejects.toThrow(
      /body breaks its contract/,
    )
  })

  it("rejects a wrong status", async () => {
    await expect(
      readBody(json({ ok: true }, { status: 201 }), "GET /api/health", 200),
    ).rejects.toThrow(/status/)
  })

  it("rejects a content type that is not JSON", async () => {
    await expect(
      readBody(
        new Response('{"ok":true}', {
          headers: { "content-type": "text/plain" },
        }),
        "GET /api/health",
        200,
      ),
    ).rejects.toThrow(/content type/)
  })

  it("reads an error body of any route as a serialized error", async () => {
    const error = {
      action: "Entre novamente.",
      code: "SESSION_INVALID",
      message: "Sessão inválida.",
      name: "UnauthorizedError",
      statusCode: 401,
    }

    await expect(
      readBody(json(error, { status: 401 }), "GET /api/trends", 401),
    ).resolves.toEqual(error)
  })

  it("rejects an error body whose statusCode differs from the response status", async () => {
    await expect(
      readBody(
        json(
          {
            action: "Verifique.",
            code: "RESOURCE_NOT_FOUND",
            message: "Não encontrado.",
            name: "NotFoundError",
            statusCode: 400,
          },
          { status: 404 },
        ),
        "GET /api/trends",
        404,
      ),
    ).rejects.toThrow(/statusCode of the error body/)
  })
})
