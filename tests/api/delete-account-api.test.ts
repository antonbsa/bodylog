import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"

import { app } from "../../apps/api/src/app"
import { UserRepository } from "../../apps/api/src/db/repositories/users"
import { readBody } from "./contracts"
import { createTestEnv, TEST_ORIGIN } from "./test-env"

const tokenOf = (userId: string) => `token-${userId}`

/** Ana and Bia each own at least one row in every table. */
function setup() {
  const testEnv = createTestEnv()
  const { env, sqlite } = testEnv

  function seed(userId: string) {
    const cookie = testEnv.signIn(userId)

    testEnv.insertMeasurement(userId, {
      date: "2026-06-08",
      id: `${userId}-08`,
      weight_kg: 60,
    })
    testEnv.insertJointPain(`${userId}-08`, "kneeRight", 2)
    testEnv.insertWaterLog(userId, "2026-06-08", 500)

    for (const sql of [
      "INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at) VALUES ('github', :id, :id, :id || '@example.com', 't')",
      "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at) VALUES (:id, :id, 'https://push.example/' || :id, 'k', 'a', 't')",
      "INSERT INTO goals (id, user_id, type, start_date, start_weight_kg, target_weight_kg, created_at, updated_at) VALUES (:id, :id, 'lose', '2026-06-08', 60, 55, 't', 't')",
      "INSERT INTO water_containers (id, user_id, name, capacity_ml, is_default, created_at, updated_at) VALUES (:id, :id, 'Bottle', 500, 1, 't', 't')",
    ]) {
      sqlite.prepare(sql).run({ id: userId })
    }

    sqlite
      .prepare(
        "INSERT INTO api_tokens (id, user_id, name, token_hash, last_four, created_at) VALUES (?, ?, 'Agent', ?, 'abcd', 't')",
      )
      .run(
        userId,
        userId,
        createHash("sha256").update(tokenOf(userId)).digest("hex"),
      )

    return cookie
  }

  const ana = seed("ana")
  const bia = seed("bia")
  const request = (path: string, init: RequestInit = {}) =>
    app.request(path, init, env)
  const deleteMe = (headers: Record<string, string>) =>
    request("/api/me", {
      headers: { origin: TEST_ORIGIN, ...headers },
      method: "DELETE",
    })

  /** How many rows the user owns per table, read from the schema so a table added later is covered too. */
  function ownedRows(userId: string) {
    const tables = sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
      )
      .all() as Array<{ name: string }>

    return Object.fromEntries(
      tables.map(({ name }) => {
        const owner =
          name === "users"
            ? "id = ?"
            : name === "measurement_joint_pain"
              ? "measurement_id LIKE ? || '-%'"
              : "user_id = ?"
        const { count } = sqlite
          .prepare(`SELECT COUNT(*) AS count FROM ${name} WHERE ${owner}`)
          .get(userId) as { count: number }

        return [name, count]
      }),
    )
  }

  return { ...testEnv, ana, bia, deleteMe, ownedRows, request }
}

describe("DELETE /api/me", () => {
  it("removes the account's rows from every table and leaves another account's", async () => {
    const { ana, deleteMe, ownedRows } = setup()
    const before = ownedRows("ana")
    const biaBefore = ownedRows("bia")

    expect(Object.values(before)).not.toContain(0)
    await readBody(await deleteMe({ cookie: ana }), "DELETE /api/me", 200)

    expect(ownedRows("ana")).toEqual(
      Object.fromEntries(Object.keys(before).map((table) => [table, 0])),
    )
    expect(ownedRows("bia")).toEqual(biaBefore)
  })

  it("clears the cookie and ends the account's sessions and tokens everywhere", async () => {
    const { ana, bia, createSession, deleteMe, request } = setup()
    const otherDevice = createSession("ana")
    const collector = (userId: string) =>
      request("/api/collector/measurements?from=2026-06-01&to=2026-06-10", {
        headers: { authorization: `Bearer ${tokenOf(userId)}` },
      })

    expect((await collector("ana")).status).toBe(200)

    const response = await deleteMe({ cookie: ana })

    expect(response.headers.get("set-cookie")).toMatch(
      /^weekilo_session=;.*Max-Age=0/,
    )

    for (const [cookie, status] of [
      [ana, 401],
      [otherDevice, 401],
      [bia, 200],
    ] as const) {
      expect(
        (await request("/api/auth/session", { headers: { cookie } })).status,
      ).toBe(status)
    }

    expect((await collector("ana")).status).toBe(401)
    expect((await collector("bia")).status).toBe(200)
  })

  it("gives the same identity a new, empty account on its next sign-in", async () => {
    const { ana, deleteMe, env, ownedRows } = setup()

    await deleteMe({ cookie: ana })

    const user = await new UserRepository(env.DB).upsertFromProfile(
      {
        displayName: "ana",
        email: "ana@example.com",
        provider: "github",
        providerUserId: "ana",
      },
      "en",
    )

    expect(user.id).not.toBe("ana")
    expect(ownedRows(user.id)).toMatchObject({ measurements: 0, users: 1 })
  })

  it("refuses a request without a session or from another site", async () => {
    const { ana, deleteMe, ownedRows } = setup()

    expect((await deleteMe({})).status).toBe(401)
    expect(
      (await deleteMe({ cookie: ana, origin: "https://evil.example" })).status,
    ).toBe(403)
    expect(ownedRows("ana")).toMatchObject({ measurements: 1, users: 1 })
  })
})
