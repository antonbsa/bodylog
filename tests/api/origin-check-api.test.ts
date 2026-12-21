import { describe, expect, it } from "vitest"

import { app } from "../../apps/api/src/app"
import {
  createSignedInEnv,
  createTestEnv,
  SIGNED_IN_COOKIE,
  SIGNED_IN_USER_ID,
  TEST_ORIGIN,
} from "./test-env"

const FOREIGN_ORIGIN = "https://other.example.test"

function csvForm() {
  const form = new FormData()

  form.append(
    "file",
    new File(["Data;Peso\n28/6/2026;72,5\n"], "m.csv", { type: "text/csv" }),
  )

  return form
}

describe("origin check on cookie-authenticated writes", () => {
  it("rejects a text/plain write from a foreign origin and changes nothing", async () => {
    const { env, measurementRows } = createSignedInEnv([
      { date: "2026-06-10", id: "m1", weight_kg: 70 },
    ])
    const response = await app.request(
      "/api/measurements/m1",
      {
        headers: {
          "content-type": "text/plain",
          cookie: SIGNED_IN_COOKIE,
          origin: FOREIGN_ORIGIN,
          "sec-fetch-site": "same-site",
        },
        method: "DELETE",
      },
      env,
    )

    expect(response.status).toBe(403)
    expect(measurementRows(SIGNED_IN_USER_ID)).toHaveLength(1)
  })

  it("rejects a CSV import form from a foreign origin and writes nothing", async () => {
    const { env, measurementRows } = createSignedInEnv()
    const response = await app.request(
      "/api/import/csv",
      {
        body: csvForm(),
        headers: { cookie: SIGNED_IN_COOKIE, origin: FOREIGN_ORIGIN },
        method: "POST",
      },
      env,
    )

    expect(response.status).toBe(403)
    expect(measurementRows(SIGNED_IN_USER_ID)).toEqual([])
  })

  it("accepts the CSV import from the app's own origin", async () => {
    const { env, measurementRows } = createSignedInEnv()
    const response = await app.request(
      "/api/import/csv",
      {
        body: csvForm(),
        headers: { cookie: SIGNED_IN_COOKIE, origin: TEST_ORIGIN },
        method: "POST",
      },
      env,
    )

    expect(response.status).toBe(200)
    expect(measurementRows(SIGNED_IN_USER_ID)).toHaveLength(1)
  })

  it("accepts a write the browser marks same-origin", async () => {
    const { env } = createSignedInEnv([
      { date: "2026-06-10", id: "m1", weight_kg: 70 },
    ])
    const response = await app.request(
      "/api/measurements/m1",
      {
        headers: { cookie: SIGNED_IN_COOKIE, "sec-fetch-site": "same-origin" },
        method: "DELETE",
      },
      env,
    )

    expect(response.status).toBe(200)
  })

  it("keeps the session when a foreign origin posts to logout", async () => {
    const { env, signIn, sqlite } = createTestEnv()
    const cookie = await signIn()
    const response = await app.request(
      "/api/auth/logout",
      { headers: { cookie, origin: FOREIGN_ORIGIN }, method: "POST" },
      env,
    )

    expect(response.status).toBe(403)
    expect(sqlite.prepare("SELECT * FROM sessions").all()).toHaveLength(1)
  })

  it("answers 401 before the origin check when there is no session", async () => {
    const { env } = createSignedInEnv()
    const response = await app.request(
      "/api/measurements/m1",
      { headers: { origin: FOREIGN_ORIGIN }, method: "DELETE" },
      env,
    )

    expect(response.status).toBe(401)
  })
})
