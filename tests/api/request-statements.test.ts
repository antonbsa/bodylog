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
