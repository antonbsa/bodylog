import { describe, expect, it } from "vitest"

import { app } from "../../apps/api/src/app"
import { readBody } from "./contracts"
import { createTestEnv, TEST_ORIGIN } from "./test-env"

/** Ana (180 cm) and Bia each sign in, own measurements and create one token through `POST /api/tokens`. */
async function setup() {
  const testEnv = createTestEnv()

  testEnv.createUser("ana", "Ana", { heightCm: 180 })
  testEnv.createUser("bia", "Bia")
  const anaCookie = testEnv.createSession("ana")
  const biaCookie = testEnv.createSession("bia")

  for (const [date, weight, bodyFat] of [
    ["2026-06-12", 72.4, 14.2],
    ["2026-06-10", 72.9, null],
    ["2026-06-11", 72.6, null],
  ] as const) {
    testEnv.insertMeasurement("ana", {
      body_fat_percentage: bodyFat,
      created_at: "2026-06-01T00:00:00.000Z",
      date,
      updated_at: "2026-06-02T00:00:00.000Z",
      weight_kg: weight,
    })
  }

  testEnv.insertMeasurement("bia", { date: "2026-06-11", weight_kg: 60 })

  const createToken = async (cookie: string) => {
    const response = await app.request(
      "/api/tokens",
      {
        body: JSON.stringify({ name: "Agente" }),
        headers: { cookie, "content-type": "application/json" },
        method: "POST",
      },
      testEnv.env,
    )

    return await readBody(response, "POST /api/tokens", 201)
  }

  const anaToken = await createToken(anaCookie)
  const biaToken = await createToken(biaCookie)

  const collect = (headers: Record<string, string>, query = "") =>
    app.request(`/api/collector/measurements${query}`, { headers }, testEnv.env)

  return { ...testEnv, anaCookie, anaToken, biaToken, collect }
}

/** Ana hides body fat in Settings, the way the app does. */
async function hideBodyFat(testEnv: Awaited<ReturnType<typeof setup>>) {
  const response = await app.request(
    "/api/me",
    {
      body: JSON.stringify({ measurementFields: ["musclePercentage"] }),
      headers: {
        cookie: testEnv.anaCookie,
        "content-type": "application/json",
      },
      method: "PATCH",
    },
    testEnv.env,
  )

  expect(response.status).toBe(200)
}

const bearer = (token: string) => ({ authorization: `Bearer ${token}` })

function readCollected(response: Response) {
  return readBody(response, "GET /api/collector/measurements", 200)
}

describe("GET /api/collector/measurements", () => {
  it("returns the token owner's measurements in date order with derived values", async () => {
    const { anaToken, collect } = await setup()
    const response = await collect(bearer(anaToken.token))

    const body = await readCollected(response)

    expect(body).toMatchObject({
      count: 3,
      filters: { from: null, to: null },
      heightCm: 180,
    })
    expect(body.items.map((item) => item.date)).toEqual([
      "2026-06-10",
      "2026-06-11",
      "2026-06-12",
    ])
    expect(body.items[2]).toEqual({
      bodyFatPercentage: 14.2,
      createdAt: "2026-06-01T00:00:00.000Z",
      date: "2026-06-12",
      derived: { bmi: 22.35, bodyFatKg: 10.28, muscleKg: null },
      disposition: null,
      energy: null,
      alcohol: null,
      offProtocol: null,
      sick: null,
      jointPain: {},
      musclePercentage: null,
      notes: null,
      restingMetabolismKcal: null,
      sleepHours: null,
      updatedAt: "2026-06-02T00:00:00.000Z",
      waistCm: null,
      weightKg: 72.4,
    })
  })

  it("returns the body-state fields of a record that sets them", async () => {
    const testEnv = await setup()

    testEnv.insertMeasurement("ana", {
      alcohol: 2,
      date: "2026-06-13",
      energy: 3,
      off_protocol: 1,
      sick: 1,
      weight_kg: 72,
    })

    const body = await readCollected(
      await testEnv.collect(bearer(testEnv.anaToken.token)),
    )

    expect(body.items.at(-1)).toMatchObject({
      alcohol: 2,
      energy: 3,
      offProtocol: true,
      sick: true,
    })
  })

  it("returns each record's recorded joints as a sparse map, never another user's", async () => {
    const testEnv = await setup()

    testEnv.insertMeasurement("ana", {
      date: "2026-06-13",
      id: "ana-13",
      weight_kg: 72,
    })
    testEnv.insertJointPain("ana-13", "kneeRight", 2)
    testEnv.insertJointPain("ana-13", "neck", 1)
    testEnv.insertMeasurement("bia", {
      date: "2026-06-13",
      id: "bia-13",
      weight_kg: 60,
    })
    testEnv.insertJointPain("bia-13", "hipLeft", 4)

    const body = await readCollected(
      await testEnv.collect(bearer(testEnv.anaToken.token)),
    )

    expect(body.items.at(-1)?.jointPain).toEqual({ kneeRight: 2, neck: 1 })
    expect(body.items[0]?.jointPain).toEqual({})
  })

  it("returns every field even when the account has hidden some of them", async () => {
    const testEnv = await setup()

    await hideBodyFat(testEnv)

    const body = await readCollected(
      await testEnv.collect(bearer(testEnv.anaToken.token)),
    )

    expect(body.items[2]).toMatchObject({
      bodyFatPercentage: 14.2,
      derived: { bodyFatKg: 10.28 },
    })
  })

  it("returns only the token owner's data, with a null height and BMI when unset", async () => {
    const { biaToken, collect } = await setup()
    const body = await readCollected(await collect(bearer(biaToken.token)))

    expect(body.count).toBe(1)
    expect(body.heightCm).toBeNull()
    expect(body.items[0]).toMatchObject({
      date: "2026-06-11",
      derived: { bmi: null },
      weightKg: 60,
    })
  })

  it("filters by an inclusive date range", async () => {
    const { anaToken, collect } = await setup()
    const body = await readCollected(
      await collect(bearer(anaToken.token), "?from=2026-06-11&to=2026-06-12"),
    )

    expect(body.filters).toEqual({ from: "2026-06-11", to: "2026-06-12" })
    expect(body.count).toBe(2)
    expect(body.items.map((item) => item.date)).toEqual([
      "2026-06-11",
      "2026-06-12",
    ])
  })

  it("filters by one side of the range, echoing the other as null", async () => {
    const { anaToken, collect } = await setup()

    for (const [query, filters, dates] of [
      [
        "from=2026-06-11",
        { from: "2026-06-11", to: null },
        ["2026-06-11", "2026-06-12"],
      ],
      [
        "to=2026-06-11",
        { from: null, to: "2026-06-11" },
        ["2026-06-10", "2026-06-11"],
      ],
    ] as const) {
      const body = await readCollected(
        await collect(bearer(anaToken.token), `?${query}`),
      )

      expect(body.filters, query).toEqual(filters)
      expect(
        body.items.map((item) => item.date),
        query,
      ).toEqual(dates)
    }
  })

  it("returns an empty list when from is after to", async () => {
    const { anaToken, collect } = await setup()
    const response = await collect(
      bearer(anaToken.token),
      "?from=2026-06-12&to=2026-06-10",
    )

    expect(await readCollected(response)).toMatchObject({
      count: 0,
      items: [],
    })
  })

  it("rejects a malformed or impossible date with 400", async () => {
    const { anaToken, collect } = await setup()

    for (const query of ["?from=11/06/2026", "?from=", "?to=2026-02-31"]) {
      const response = await collect(bearer(anaToken.token), query)

      expect(
        await readBody(response, "GET /api/collector/measurements", 400),
      ).toMatchObject({
        code: "INVALID_DATE",
      })
    }
  })

  it("returns 404, not 401, for an unknown collector path", async () => {
    const { env } = await setup()
    const response = await app.request("/api/collector/measurement", {}, env)

    expect(response.status).toBe(404)
  })

  it("accepts the bearer scheme in any case", async () => {
    const { anaToken, collect } = await setup()
    const response = await collect({
      authorization: `bEaReR ${anaToken.token}`,
    })

    expect(response.status).toBe(200)
  })

  it("rejects a wrong, missing or non-bearer token with the standard 401 body", async () => {
    const { anaToken, collect } = await setup()

    for (const headers of [
      bearer("bl_wrong"),
      {},
      { authorization: "Bearer" },
      { authorization: `Basic ${anaToken.token}` },
    ]) {
      const response = await collect(headers)

      expect(
        await readBody(response, "GET /api/collector/measurements", 401),
      ).toMatchObject({
        code: "API_TOKEN_INVALID",
        name: "UnauthorizedError",
      })
    }
  })

  it("rejects a revoked token", async () => {
    const { anaCookie, anaToken, collect, env } = await setup()

    await app.request(
      `/api/tokens/${anaToken.item.id}`,
      {
        headers: { cookie: anaCookie, origin: TEST_ORIGIN },
        method: "DELETE",
      },
      env,
    )

    expect((await collect(bearer(anaToken.token))).status).toBe(401)
  })

  it("does not accept the session cookie alone", async () => {
    const { anaCookie, collect } = await setup()

    expect((await collect({ cookie: anaCookie })).status).toBe(401)
  })

  it("records the last use, which the token list then shows", async () => {
    const { anaCookie, anaToken, collect, env } = await setup()
    const before = Date.now()

    await collect(bearer(anaToken.token))

    const list = await readBody(
      await app.request("/api/tokens", { headers: { cookie: anaCookie } }, env),
      "GET /api/tokens",
      200,
    )
    const lastUsedAt = list.items[0].lastUsedAt

    expect(lastUsedAt).not.toBeNull()
    expect(Date.parse(lastUsedAt!)).toBeGreaterThanOrEqual(before)
  })

  it("does not authorize any other route", async () => {
    const { anaToken, env } = await setup()
    const attempts = [
      ["GET", "/api/export/csv"],
      ["GET", "/api/measurements"],
      ["GET", "/api/dashboard/weekly"],
      ["GET", "/api/history/weeks"],
      ["GET", "/api/trends"],
      ["POST", "/api/import/csv"],
      ["PUT", "/api/measurements/by-date/2026-06-11"],
      ["DELETE", "/api/measurements/ana-2026-06-11"],
      ["GET", "/api/me"],
      ["GET", "/api/tokens"],
      ["POST", "/api/tokens"],
      ["DELETE", `/api/tokens/${anaToken.item.id}`],
    ]

    for (const [method, path] of attempts) {
      const response = await app.request(
        path,
        { headers: bearer(anaToken.token), method },
        env,
      )

      expect(response.status, `${method} ${path}`).toBe(401)
    }
  })
})

describe("GET /api/collector/water", () => {
  async function setupWater() {
    const testEnv = await setup()

    testEnv.insertWaterLog("ana", "2026-06-12", 500)
    testEnv.insertWaterLog("ana", "2026-06-10", 500)
    testEnv.insertWaterLog("ana", "2026-06-10", 1100)
    testEnv.insertWaterLog("ana", "2026-06-10", -100)
    testEnv.insertWaterLog("bia", "2026-06-10", 300)
    testEnv.insertWaterLog("bia", "2026-06-11", 200)

    const collectWater = (headers: Record<string, string>, query = "") =>
      app.request(`/api/collector/water${query}`, { headers }, testEnv.env)
    const readWater = async (query = "") =>
      readBody(
        await collectWater(bearer(testEnv.anaToken.token), query),
        "GET /api/collector/water",
        200,
      )

    return { ...testEnv, collectWater, readWater }
  }

  it("returns the token owner's total per date with a log, oldest first", async () => {
    const { readWater } = await setupWater()

    expect(await readWater()).toEqual({
      count: 2,
      filters: { from: null, to: null },
      items: [
        { date: "2026-06-10", totalMl: 1500 },
        { date: "2026-06-12", totalMl: 500 },
      ],
    })
  })

  it("keeps a date whose logs cancel out, with a zero total", async () => {
    const testEnv = await setupWater()

    testEnv.insertWaterLog("ana", "2026-06-11", 300)
    testEnv.insertWaterLog("ana", "2026-06-11", -300)

    expect((await testEnv.readWater()).items).toContainEqual({
      date: "2026-06-11",
      totalMl: 0,
    })
  })

  it("filters by an inclusive date range, open on an omitted side", async () => {
    const testEnv = await setupWater()

    testEnv.insertWaterLog("ana", "2026-06-11", 200)

    for (const [query, dates] of [
      ["?from=2026-06-11&to=2026-06-12", ["2026-06-11", "2026-06-12"]],
      ["?from=2026-06-11", ["2026-06-11", "2026-06-12"]],
      ["?to=2026-06-11", ["2026-06-10", "2026-06-11"]],
      ["?from=2026-06-12&to=2026-06-10", []],
    ] as const) {
      const body = await testEnv.readWater(query)

      expect(
        body.items.map((item) => item.date),
        query,
      ).toEqual(dates)
    }
  })

  it("rejects a malformed or impossible date with 400", async () => {
    const { anaToken, collectWater } = await setupWater()

    for (const query of ["?from=11/06/2026", "?from=", "?to=2026-02-31"]) {
      const response = await collectWater(bearer(anaToken.token), query)

      expect(
        await readBody(response, "GET /api/collector/water", 400),
      ).toMatchObject({ code: "INVALID_DATE" })
    }
  })

  it("does not accept the session cookie alone", async () => {
    const { anaCookie, collectWater } = await setupWater()

    expect((await collectWater({ cookie: anaCookie })).status).toBe(401)
  })

  it("returns totals whether Water is on or off", async () => {
    const testEnv = await setupWater()
    const switchWater = async (waterEnabled: boolean) => {
      const response = await app.request(
        "/api/me",
        {
          body: JSON.stringify({ waterEnabled }),
          headers: {
            cookie: testEnv.anaCookie,
            "content-type": "application/json",
          },
          method: "PATCH",
        },
        testEnv.env,
      )

      expect(response.status).toBe(200)
    }

    // Off is the default, then turned on and back off.
    expect((await testEnv.readWater()).count).toBe(2)
    await switchWater(true)
    expect((await testEnv.readWater()).count).toBe(2)
    await switchWater(false)
    expect((await testEnv.readWater()).count).toBe(2)
  })
})
