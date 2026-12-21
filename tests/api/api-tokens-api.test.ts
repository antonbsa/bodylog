import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"

import { app } from "../../apps/api/src/app"
import { readBody } from "./contracts"
import { createTestEnv, TEST_ORIGIN } from "./test-env"

function setup() {
  const testEnv = createTestEnv()
  const ana = testEnv.signIn("ana")
  const bia = testEnv.signIn("bia")

  const request = (
    headers: Record<string, string>,
    path: string,
    init: RequestInit = {},
  ) =>
    app.request(
      path,
      { ...init, headers: { ...headers, origin: TEST_ORIGIN } },
      testEnv.env,
    )

  const create = (cookie: string, name: unknown) =>
    request({ cookie, "content-type": "application/json" }, "/api/tokens", {
      body: JSON.stringify({ name }),
      method: "POST",
    })

  const list = async (cookie: string) =>
    await readBody(
      await request({ cookie }, "/api/tokens"),
      "GET /api/tokens",
      200,
    )

  const revoke = (cookie: string, id: string) =>
    request({ cookie }, `/api/tokens/${id}`, { method: "DELETE" })

  const tokenRows = () =>
    testEnv.sqlite
      .prepare("SELECT * FROM api_tokens ORDER BY created_at")
      .all() as Array<Record<string, unknown>>

  return { ...testEnv, ana, bia, create, list, request, revoke, tokenRows }
}

describe("POST /api/tokens", () => {
  it("returns the token once and stores only its hash", async () => {
    const { ana, create, tokenRows } = setup()
    const response = await create(ana, "  Agente  ")
    const body = await readBody(response, "POST /api/tokens", 201)
    expect(body.token).toMatch(/^bl_[A-Za-z0-9_-]{43}$/)
    expect(body.item).toEqual({
      createdAt: expect.any(String),
      id: expect.any(String),
      lastFour: body.token.slice(-4),
      lastUsedAt: null,
      name: "Agente",
    })

    const [row] = tokenRows()

    expect(row.token_hash).toBe(
      createHash("sha256").update(body.token).digest("hex"),
    )
    expect(Object.values(row)).not.toContain(body.token)
  })

  it.each([
    ["empty", ""],
    ["blank", "   "],
    ["longer than 50 characters", "a".repeat(51)],
    ["not a string", 42],
    ["missing", undefined],
  ])("rejects a name that is %s", async (_, name) => {
    const { ana, create, tokenRows } = setup()
    const response = await create(ana, name)

    expect(await readBody(response, "POST /api/tokens", 400)).toMatchObject({
      code: "INVALID_API_TOKEN_NAME",
      params: { max: 50 },
    })
    expect(tokenRows()).toEqual([])
  })

  it.each([
    ["null", "null"],
    ["an array", "[]"],
    ["a string", '"x"'],
    ["malformed JSON", "{"],
    ["empty", ""],
  ])("rejects a body that is %s", async (_, raw) => {
    const { ana, request, tokenRows } = setup()
    const response = await request(
      { cookie: ana, "content-type": "application/json" },
      "/api/tokens",
      { body: raw, method: "POST" },
    )

    expect(await readBody(response, "POST /api/tokens", 400)).toMatchObject({
      code: "INVALID_API_TOKEN_NAME",
    })
    expect(tokenRows()).toEqual([])
  })

  it("trims the stored name and ignores unknown keys", async () => {
    const { ana, request, tokenRows } = setup()
    const response = await request(
      { cookie: ana, "content-type": "application/json" },
      "/api/tokens",
      { body: JSON.stringify({ foo: 1, name: "  Agente  " }), method: "POST" },
    )

    expect((await readBody(response, "POST /api/tokens", 201)).item.name).toBe(
      "Agente",
    )
    expect(tokenRows()).toEqual([expect.objectContaining({ name: "Agente" })])
  })

  it("accepts a padded name that is 50 characters once trimmed", async () => {
    const { ana, create } = setup()
    const response = await create(ana, ` ${"a".repeat(50)} `)

    expect((await readBody(response, "POST /api/tokens", 201)).item.name).toBe(
      "a".repeat(50),
    )
  })

  it("accepts a name of exactly 50 characters", async () => {
    const { ana, create } = setup()

    expect((await create(ana, "a".repeat(50))).status).toBe(201)
  })

  it("rejects a name the user already has, but not one another user has", async () => {
    const { ana, bia, create } = setup()

    await create(ana, "Agente")
    const duplicate = await create(ana, " Agente ")

    expect(await readBody(duplicate, "POST /api/tokens", 400)).toMatchObject({
      code: "DUPLICATE_API_TOKEN_NAME",
    })
    expect((await create(bia, "Agente")).status).toBe(201)
  })

  it("rejects a fourth token until one is revoked", async () => {
    const { ana, create, list, revoke } = setup()

    for (const name of ["Um", "Dois", "Três"]) {
      expect((await create(ana, name)).status).toBe(201)
    }

    const fourth = await create(ana, "Quatro")

    expect(await readBody(fourth, "POST /api/tokens", 400)).toMatchObject({
      code: "API_TOKEN_LIMIT_REACHED",
      params: { max: 3 },
    })

    const [first] = (await list(ana)).items

    expect((await revoke(ana, first.id)).status).toBe(200)
    expect((await create(ana, "Quatro")).status).toBe(201)
  })
})

describe("GET /api/tokens", () => {
  it("lists the caller's tokens, oldest first, never with the token itself", async () => {
    const { ana, create, request } = setup()
    const first = await readBody(
      await create(ana, "Agente"),
      "POST /api/tokens",
      201,
    )
    const second = await readBody(
      await create(ana, "Planilha"),
      "POST /api/tokens",
      201,
    )

    const response = await request({ cookie: ana }, "/api/tokens")
    const text = await response.text()

    expect(response.status).toBe(200)
    expect(JSON.parse(text)).toEqual({ items: [first.item, second.item] })
    expect(text).not.toContain(first.token)
    expect(text).not.toContain(second.token)
  })
})

describe("DELETE /api/tokens/:id", () => {
  it("deletes the caller's token", async () => {
    const { ana, create, list, revoke, tokenRows } = setup()
    const { item } = await readBody(
      await create(ana, "Agente"),
      "POST /api/tokens",
      201,
    )
    const response = await revoke(ana, item.id)

    expect(await readBody(response, "DELETE /api/tokens/:id", 200)).toEqual({
      ok: true,
    })
    expect(tokenRows()).toEqual([])
    expect((await list(ana)).items).toEqual([])
  })

  it("answers 404 for an unknown id", async () => {
    const { ana, revoke } = setup()
    const response = await revoke(ana, "missing")

    expect(
      await readBody(response, "DELETE /api/tokens/:id", 404),
    ).toMatchObject({
      code: "API_TOKEN_NOT_FOUND",
    })
  })
})

describe("token management authorization", () => {
  it("requires a session, and a personal token is not one", async () => {
    const { ana, create, request } = setup()
    const { item, token } = await readBody(
      await create(ana, "Agente"),
      "POST /api/tokens",
      201,
    )

    const anonymous: Record<string, string>[] = [
      {},
      { authorization: `Bearer ${token}` },
    ]

    for (const headers of anonymous) {
      const responses = await Promise.all([
        request(headers, "/api/tokens"),
        request(
          { ...headers, "content-type": "application/json" },
          "/api/tokens",
          { body: JSON.stringify({ name: "Outro" }), method: "POST" },
        ),
        request(headers, `/api/tokens/${item.id}`, { method: "DELETE" }),
      ])

      expect(responses.map((response) => response.status)).toEqual([
        401, 401, 401,
      ])
    }
  })
})
