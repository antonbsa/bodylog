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

describe("statements per token request", () => {
  it("reads the user once on the collector route", async () => {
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
    const response = await app.request(
      "/api/collector/measurements",
      { headers: { authorization: `Bearer ${token}` } },
      testEnv.env,
    )
    const statements = prepare.mock.calls.map(([sql]) => sql)

    expect(response.status).toBe(200)
    expect(statements.filter((sql) => /\busers\b/.test(sql))).toHaveLength(1)
  })
})
