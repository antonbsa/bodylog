import { describe, expect, it, vi } from "vitest"

import { app } from "../../apps/api/src/app"
import { createTestEnv } from "./test-env"

/** Every SQL text prepared while `app.request` serves `path` as the signed-in user. */
async function statementsFor(path: string) {
  const testEnv = createTestEnv()

  testEnv.createUser("ana", "Ana", { heightCm: 180 })

  const cookie = testEnv.createSession("ana")
  const prepare = vi.spyOn(testEnv.env.DB, "prepare")
  const response = await app.request(path, { headers: { cookie } }, testEnv.env)

  expect(response.status).toBe(200)

  return prepare.mock.calls.map(([sql]) => sql)
}

describe("statements per session request", () => {
  it.each(["/api/dashboard/weekly", "/api/auth/session"])(
    "reads the session and its user in one statement on %s",
    async (path) => {
      const statements = await statementsFor(path)
      const userReads = statements.filter((sql) => /\busers\b/.test(sql))

      expect(userReads).toHaveLength(1)
      expect(userReads[0]).toMatch(/\bsessions\b/)
    },
  )
})

/** The SQL texts prepared by `request` once a token for Ana exists; `request` gets the Bearer header. */
async function tokenStatementsFor(
  request: (
    headers: Record<string, string>,
    env: ReturnType<typeof createTestEnv>["env"],
  ) => Response | Promise<Response>,
) {
  const testEnv = createTestEnv()

  testEnv.createUser("ana", "Ana", { heightCm: 180 })

  const created = await app.request(
    "/api/tokens",
    {
      body: JSON.stringify({ name: "Agente" }),
      headers: {
        cookie: testEnv.createSession("ana"),
        "content-type": "application/json",
      },
      method: "POST",
    },
    testEnv.env,
  )
  const { token } = (await created.json()) as { token: string }
  const prepare = vi.spyOn(testEnv.env.DB, "prepare")
  const response = await request(
    { authorization: `Bearer ${token}` },
    testEnv.env,
  )

  expect(response.status).toBe(200)
  // A streamed body (MCP) runs its tool while it is read, so statements are collected after it ends
  await response.text()

  return prepare.mock.calls.map(([sql]) => sql)
}

describe("statements per token request", () => {
  it("reads the user once on the collector route", async () => {
    const statements = await tokenStatementsFor((headers, env) =>
      app.request("/api/collector/measurements", { headers }, env),
    )

    expect(statements.filter((sql) => /\busers\b/.test(sql))).toHaveLength(1)
  })

  it("reads the user once for an MCP measurements tool call", async () => {
    const statements = await tokenStatementsFor((headers, env) =>
      app.request(
        "/mcp",
        {
          body: JSON.stringify({
            id: 1,
            jsonrpc: "2.0",
            method: "tools/call",
            params: { name: "list_measurements", arguments: {} },
          }),
          headers: {
            ...headers,
            accept: "application/json, text/event-stream",
            "content-type": "application/json",
          },
          method: "POST",
        },
        env,
      ),
    )

    expect(statements.some((sql) => /\bmeasurements\b/.test(sql))).toBe(true)
    expect(statements.filter((sql) => /\busers\b/.test(sql))).toHaveLength(1)
  })
})
