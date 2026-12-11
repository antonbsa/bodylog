import { describe, expect, it } from "vitest"

import { app } from "../../apps/api/src/app"
import type { VapidPublicKeyResponse } from "../../contracts/push"
import { readBody } from "./contracts"
import { createTestEnv } from "./test-env"

const subscription = {
  endpoint: "https://push.example.com/send/abc",
  keys: { auth: "auth-secret", p256dh: "p256dh-key" },
}

function setup() {
  const testEnv = createTestEnv()
  const ana = testEnv.signIn("ana")
  const bia = testEnv.signIn("bia")
  const request = (cookie: string, path: string, init: RequestInit = {}) =>
    app.request(
      path,
      { ...init, headers: { ...init.headers, cookie } },
      testEnv.env,
    )
  const send = (cookie: string, method: string, body: unknown) =>
    request(cookie, "/api/push-subscriptions", {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
      method,
    })
  const rows = () =>
    testEnv.sqlite
      .prepare(
        "SELECT user_id, endpoint, p256dh, auth FROM push_subscriptions ORDER BY endpoint",
      )
      .all() as Array<Record<string, string>>

  return { ...testEnv, ana, bia, request, rows, send }
}

describe("GET /api/push/vapid-public-key", () => {
  it("returns the public key from the environment", async () => {
    const { ana, request } = setup()
    const response = await request(ana, "/api/push/vapid-public-key")

    expect(
      await readBody(response, "GET /api/push/vapid-public-key", 200),
    ).toEqual({
      publicKey: "test-vapid-public-key",
    } satisfies VapidPublicKeyResponse)
  })

  it("requires a session", async () => {
    const { env } = createTestEnv()
    const response = await app.request("/api/push/vapid-public-key", {}, env)

    expect(response.status).toBe(401)
  })
})

describe("POST /api/push-subscriptions", () => {
  it("stores the caller's subscription", async () => {
    const { ana, rows, send } = setup()
    const response = await send(ana, "POST", subscription)

    expect(
      await readBody(response, "POST /api/push-subscriptions", 200),
    ).toEqual({ ok: true })
    expect(rows()).toEqual([
      {
        auth: "auth-secret",
        endpoint: subscription.endpoint,
        p256dh: "p256dh-key",
        user_id: "ana",
      },
    ])
  })

  it("upserts by endpoint, refreshing the keys instead of adding a row", async () => {
    const { ana, rows, send } = setup()

    await send(ana, "POST", subscription)
    await send(ana, "POST", {
      ...subscription,
      keys: { auth: "new-auth", p256dh: "new-p256dh" },
    })

    expect(rows()).toEqual([
      expect.objectContaining({ auth: "new-auth", p256dh: "new-p256dh" }),
    ])
  })

  it("moves an endpoint stored under another account to the caller", async () => {
    const { ana, bia, rows, send } = setup()

    await send(ana, "POST", subscription)
    await send(bia, "POST", subscription)

    expect(rows()).toEqual([expect.objectContaining({ user_id: "bia" })])
  })

  it("keeps one row per device of the same account", async () => {
    const { ana, rows, send } = setup()

    await send(ana, "POST", subscription)
    await send(ana, "POST", {
      ...subscription,
      endpoint: "https://push.example.com/send/other",
    })

    expect(rows()).toHaveLength(2)
  })

  it.each([
    ["a body that isn't an object", "x"],
    ["no endpoint", { keys: subscription.keys }],
    ["an endpoint that isn't https", { ...subscription, endpoint: "http://a" }],
    ["an endpoint that isn't a URL", { ...subscription, endpoint: "nope" }],
    ["no keys", { endpoint: subscription.endpoint }],
    [
      "an empty auth key",
      { ...subscription, keys: { auth: "", p256dh: "p256dh-key" } },
    ],
    [
      "a p256dh key that isn't a string",
      { ...subscription, keys: { auth: "a", p256dh: 1 } },
    ],
    ["null keys", { ...subscription, keys: null }],
    ["array keys", { ...subscription, keys: [] }],
    ["an endpoint that isn't a string", { ...subscription, endpoint: 1 }],
    ["an ftp endpoint", { ...subscription, endpoint: "ftp://a/b" }],
    ["a null body", null],
  ])("rejects %s with 400 and stores nothing", async (_, body) => {
    const { ana, rows, send } = setup()
    const response = await send(ana, "POST", body)

    expect(
      await readBody(response, "POST /api/push-subscriptions", 400),
    ).toEqual({
      action: "Ative o lembrete de novo e tente outra vez.",
      message: "Inscrição de notificações inválida.",
      name: "ValidationError",
      statusCode: 400,
    })
    expect(rows()).toEqual([])
  })

  it("accepts the expirationTime a browser sends and stores only the known fields", async () => {
    const { ana, rows, send } = setup()
    const response = await send(ana, "POST", {
      ...subscription,
      expirationTime: null,
    })

    expect(response.status).toBe(200)
    expect(rows()).toEqual([
      {
        auth: "auth-secret",
        endpoint: subscription.endpoint,
        p256dh: "p256dh-key",
        user_id: "ana",
      },
    ])
  })

  it("requires a session", async () => {
    const { env } = createTestEnv()
    const response = await app.request(
      "/api/push-subscriptions",
      { body: JSON.stringify(subscription), method: "POST" },
      env,
    )

    expect(response.status).toBe(401)
  })
})

describe("DELETE /api/push-subscriptions", () => {
  it("removes the caller's row for the endpoint", async () => {
    const { ana, rows, send } = setup()

    await send(ana, "POST", subscription)

    const response = await send(ana, "DELETE", {
      endpoint: subscription.endpoint,
    })

    expect(
      await readBody(response, "POST /api/push-subscriptions", 200),
    ).toEqual({ ok: true })
    expect(rows()).toEqual([])
  })

  it("leaves another account's row alone and still answers ok", async () => {
    const { ana, bia, rows, send } = setup()

    await send(ana, "POST", subscription)

    const response = await send(bia, "DELETE", {
      endpoint: subscription.endpoint,
    })

    expect(response.status).toBe(200)
    expect(rows()).toEqual([expect.objectContaining({ user_id: "ana" })])
  })

  it("answers ok for an endpoint that isn't stored", async () => {
    const { ana, send } = setup()
    const response = await send(ana, "DELETE", {
      endpoint: subscription.endpoint,
    })

    expect(response.status).toBe(200)
  })

  it.each([
    ["no endpoint", {}],
    ["an endpoint that isn't https", { endpoint: "http://a" }],
    ["an endpoint that isn't a URL", { endpoint: "nope" }],
    ["an endpoint that isn't a string", { endpoint: 1 }],
    ["a null body", null],
  ])("rejects %s with 400", async (_, body) => {
    const { ana, send } = setup()
    const response = await send(ana, "DELETE", body)

    expect(
      await readBody(response, "DELETE /api/push-subscriptions", 400),
    ).toEqual({
      action: "Ative o lembrete de novo e tente outra vez.",
      message: "Inscrição de notificações inválida.",
      name: "ValidationError",
      statusCode: 400,
    })
  })

  it("requires a session", async () => {
    const { env } = createTestEnv()
    const response = await app.request(
      "/api/push-subscriptions",
      { body: JSON.stringify({ endpoint: "https://a" }), method: "DELETE" },
      env,
    )

    expect(response.status).toBe(401)
  })
})
