import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { app } from "../../apps/api/src/app"
import type { WebPushResult } from "../../apps/api/src/features/push/web-push"
import { runWaterReminder } from "../../apps/api/src/features/reminders/water-reminder"
import { runWeeklySummary } from "../../apps/api/src/features/reminders/weekly-summary"
import { readBody } from "./contracts"
import { createTestEnv, TEST_ORIGIN } from "./test-env"

/** Ana and Bia each have a record on 2026-06-08; only Bia has one on 2026-06-09. */
function setup() {
  const testEnv = createTestEnv()
  const ana = testEnv.signIn("ana")
  const bia = testEnv.signIn("bia")

  testEnv.insertMeasurement("ana", {
    date: "2026-06-08",
    id: "ana-08",
    weight_kg: 60,
  })
  testEnv.insertMeasurement("bia", {
    date: "2026-06-08",
    id: "bia-08",
    weight_kg: 90,
  })
  testEnv.insertMeasurement("bia", {
    date: "2026-06-09",
    id: "bia-09",
    weight_kg: 91,
  })

  const request = (cookie: string, path: string, init: RequestInit = {}) =>
    app.request(
      path,
      { ...init, headers: { ...init.headers, cookie, origin: TEST_ORIGIN } },
      testEnv.env,
    )

  return { ...testEnv, ana, bia, request }
}

function csvUpload(content: string) {
  const form = new FormData()

  form.append("file", new File([content], "m.csv", { type: "text/csv" }))

  return { body: form, method: "POST" }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-06-10T12:00:00.000Z"))
})

afterEach(() => {
  vi.useRealTimers()
})

describe("per-user data", () => {
  it("lists only the caller's measurements", async () => {
    const { ana, request } = setup()
    const body = await readBody(
      await request(ana, "/api/measurements"),
      "GET /api/measurements",
      200,
    )

    expect(body.items.map((item) => item.id)).toEqual(["ana-08"])
  })

  it("loads the caller's record for a date another user also recorded", async () => {
    const { ana, bia, request } = setup()
    const anaItem = await readBody(
      await request(ana, "/api/measurements/by-date/2026-06-08"),
      "GET /api/measurements/by-date/:date",
      200,
    )

    expect(anaItem).toMatchObject({ item: { id: "ana-08", weightKg: 60 } })
    expect(
      (await request(ana, "/api/measurements/by-date/2026-06-09")).status,
    ).toBe(404)
    expect(
      await readBody(
        await request(bia, "/api/measurements/by-date/2026-06-09"),
        "GET /api/measurements/by-date/:date",
        200,
      ),
    ).toMatchObject({ item: { id: "bia-09" } })
  })

  it("lets both users record the same date, each editing only their own", async () => {
    const { ana, bia, measurementRows, request } = setup()
    const put = (cookie: string, weightKg: number) =>
      request(cookie, "/api/measurements/by-date/2026-06-10", {
        body: JSON.stringify({ weightKg }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      })

    expect((await put(ana, 61)).status).toBe(200)
    expect((await put(bia, 92)).status).toBe(200)
    expect((await put(ana, 62)).status).toBe(200)

    expect(
      measurementRows("ana").map((row) => [row.date, row.weight_kg]),
    ).toEqual([
      ["2026-06-08", 60],
      ["2026-06-10", 62],
    ])
    expect(
      measurementRows("bia").map((row) => [row.date, row.weight_kg]),
    ).toEqual([
      ["2026-06-08", 90],
      ["2026-06-09", 91],
      ["2026-06-10", 92],
    ])
  })

  it("keeps the body-state fields of each user to that user", async () => {
    const { ana, bia, request } = setup()
    const put = (cookie: string, body: object) =>
      request(cookie, "/api/measurements/by-date/2026-06-10", {
        body: JSON.stringify({ weightKg: 70, ...body }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      })

    await put(ana, { energy: 2, offProtocol: true })
    await put(bia, { energy: 5, sick: true })

    const read = async (cookie: string) =>
      readBody(
        await request(cookie, "/api/measurements/by-date/2026-06-10"),
        "GET /api/measurements/by-date/:date",
        200,
      )

    expect((await read(ana)).item).toMatchObject({
      energy: 2,
      offProtocol: true,
      sick: null,
    })
    expect((await read(bia)).item).toMatchObject({
      energy: 5,
      offProtocol: null,
      sick: true,
    })
  })

  it("keeps joint pain to the measurement's owner, on the same date too", async () => {
    const { ana, bia, jointPainRows, request } = setup()
    const put = (cookie: string, jointPain: object) =>
      request(cookie, "/api/measurements/by-date/2026-06-08", {
        body: JSON.stringify({ weightKg: 70, jointPain }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      })
    const read = async (cookie: string) =>
      (
        await readBody(
          await request(cookie, "/api/measurements/by-date/2026-06-08"),
          "GET /api/measurements/by-date/:date",
          200,
        )
      ).item.jointPain
    const list = async (cookie: string) =>
      (
        await readBody(
          await request(cookie, "/api/measurements"),
          "GET /api/measurements",
          200,
        )
      ).items.map((item) => item.jointPain)

    await put(ana, { kneeRight: 2, neck: 1 })
    await put(bia, { hipLeft: 5 })
    await put(ana, { kneeRight: 3 })

    expect(await read(ana)).toEqual({ kneeRight: 3 })
    expect(await read(bia)).toEqual({ hipLeft: 5 })
    expect(await list(ana)).toEqual([{ kneeRight: 3 }])
    expect(await list(bia)).toEqual([{}, { hipLeft: 5 }])
    expect(jointPainRows("ana")).toEqual([
      { joint: "kneeRight", level: 3, measurement_id: "ana-08" },
    ])
  })

  it("never deletes another user's joint pain", async () => {
    const { bia, insertJointPain, jointPainRows, request } = setup()

    insertJointPain("ana-08", "neck", 2)

    await request(bia, "/api/measurements/ana-08", { method: "DELETE" })

    expect(jointPainRows("ana")).toHaveLength(1)
  })

  it("never deletes another user's measurement", async () => {
    const { ana, bia, measurementRows, request } = setup()
    const response = await request(bia, "/api/measurements/ana-08", {
      method: "DELETE",
    })

    expect(response.status).toBe(404)
    expect(measurementRows("ana")).toHaveLength(1)
    expect(
      (await request(ana, "/api/measurements/ana-08", { method: "DELETE" }))
        .status,
    ).toBe(200)
  })

  it("builds the dashboard, history and trends from the caller's records", async () => {
    const { ana, request } = setup()
    const dashboard = await readBody(
      await request(ana, "/api/dashboard/weekly"),
      "GET /api/dashboard/weekly",
      200,
    )
    const history = await readBody(
      await request(ana, "/api/history/weeks"),
      "GET /api/history/weeks",
      200,
    )
    const trends = await readBody(
      await request(ana, "/api/trends"),
      "GET /api/trends",
      200,
    )

    expect(dashboard.current.recordedDates).toEqual(["2026-06-08"])
    expect(dashboard.current.averages.weightKg).toBe(60)
    expect(
      history.weeks.flatMap((week) => week.measurements.map((m) => m.id)),
    ).toEqual(["ana-08"])
    expect(trends.points.map((point) => point.weightKg)).toEqual([60])
  })

  it("exports only the caller's measurements", async () => {
    const { bia, request } = setup()
    const csv = await (await request(bia, "/api/export/csv")).text()

    expect(csv).toContain("2026-06-09")
    expect(csv).not.toContain("60")
    expect(csv.trim().split("\n")).toHaveLength(3)
  })

  it("previews and imports into the caller's account only", async () => {
    const { ana, measurementRows, request } = setup()
    const file = "date,weight_kg\n2026-06-08,61\n2026-06-09,62\n"
    const preview = await readBody(
      await request(ana, "/api/import/csv/preview", csvUpload(file)),
      "POST /api/import/csv/preview",
      200,
    )

    // Bia's 2026-06-09 doesn't count as an update for Ana.
    expect(preview).toMatchObject({ counts: { created: 1, updated: 1 } })

    expect(
      (await request(ana, "/api/import/csv", csvUpload(file))).status,
    ).toBe(200)
    expect(
      measurementRows("ana").map((row) => [row.date, row.weight_kg]),
    ).toEqual([
      ["2026-06-08", 61],
      ["2026-06-09", 62],
    ])
    expect(
      measurementRows("bia").map((row) => [row.date, row.weight_kg]),
    ).toEqual([
      ["2026-06-08", 90],
      ["2026-06-09", 91],
    ])
  })

  it("lists and revokes only the caller's API tokens", async () => {
    const { ana, bia, request, sqlite } = setup()
    const create = async (cookie: string, name: string) =>
      await readBody(
        await request(cookie, "/api/tokens", {
          body: JSON.stringify({ name }),
          headers: { "content-type": "application/json" },
          method: "POST",
        }),
        "POST /api/tokens",
        201,
      )
    const listNames = async (cookie: string) =>
      (
        await readBody(
          await request(cookie, "/api/tokens"),
          "GET /api/tokens",
          200,
        )
      ).items.map((item) => item.name)
    const anaToken = await create(ana, "Agente")

    await create(bia, "Planilha")

    expect(await listNames(ana)).toEqual(["Agente"])
    expect(await listNames(bia)).toEqual(["Planilha"])
    expect(
      (
        await request(bia, `/api/tokens/${anaToken.item.id}`, {
          method: "DELETE",
        })
      ).status,
    ).toBe(404)
    expect(sqlite.prepare("SELECT id FROM api_tokens").all()).toHaveLength(2)
  })

  it("deletes only the caller's push subscription", async () => {
    const { ana, bia, request, sqlite } = setup()
    const subscribe = (cookie: string, endpoint: string) =>
      request(cookie, "/api/push-subscriptions", {
        body: JSON.stringify({
          endpoint,
          keys: { auth: "a", p256dh: "p" },
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      })

    await subscribe(ana, "https://fcm.googleapis.com/ana")
    await subscribe(bia, "https://fcm.googleapis.com/bia")
    await request(bia, "/api/push-subscriptions", {
      body: JSON.stringify({ endpoint: "https://fcm.googleapis.com/ana" }),
      headers: { "content-type": "application/json" },
      method: "DELETE",
    })

    expect(
      sqlite
        .prepare("SELECT user_id FROM push_subscriptions ORDER BY user_id")
        .all(),
    ).toEqual([{ user_id: "ana" }, { user_id: "bia" }])
  })

  it("counts only each user's own water and container in the water reminder", async () => {
    const { sqlite, env } = setup()
    const send = vi.fn<
      (device: { endpoint: string }, payload: string) => Promise<WebPushResult>
    >(async () => ({ status: "ok" }))

    sqlite
      .prepare(
        "UPDATE users SET water_enabled = 1, water_target_ml = 3000, water_stop_time = '21:00', language = 'en'",
      )
      .run()

    for (const userId of ["ana", "bia"]) {
      sqlite
        .prepare(
          "INSERT INTO water_containers (id, user_id, name, capacity_ml, is_default, created_at, updated_at) VALUES (?, ?, ?, 500, 1, 't', 't')",
        )
        .run(`${userId}-bottle`, userId, `${userId} bottle`)
      sqlite
        .prepare(
          "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at, water_reminder) VALUES (?, ?, ?, 'p', 'a', 't', 1)",
        )
        .run(userId, userId, `https://fcm.googleapis.com/${userId}`)
    }

    sqlite
      .prepare(
        "INSERT INTO water_logs (id, user_id, amount_ml, logged_at, date, created_at) VALUES ('1', 'ana', 3000, '2026-06-10T11:00:00.000Z', '2026-06-10', 't')",
      )
      .run()

    // 09:30 in São Paulo, the run that finds the first check of a day with no logs.
    await runWaterReminder(env, new Date("2026-06-10T12:30:00.000Z"), { send })

    expect(send.mock.calls.map(([device]) => device.endpoint)).toEqual([
      "https://fcm.googleapis.com/bia",
    ])
    expect(JSON.parse(send.mock.calls[0]?.[1] ?? "").body).toContain(
      "× bia bottle)",
    )
  })

  it("summarizes each account's own week and goal", async () => {
    const { sqlite, env } = setup()
    const send = vi.fn<
      (device: { endpoint: string }, payload: string) => Promise<WebPushResult>
    >(async () => ({ status: "ok" }))

    sqlite.exec("DELETE FROM measurements; UPDATE users SET language = 'en'")

    for (const [userId, weightKg, targetKg] of [
      ["ana", 60, 55],
      ["bia", 90, 80],
    ] as const) {
      sqlite
        .prepare(
          "INSERT INTO measurements (id, user_id, date, weight_kg, created_at, updated_at) VALUES (?, ?, '2026-06-03', ?, 't', 't')",
        )
        .run(userId, userId, weightKg)
      sqlite
        .prepare(
          "INSERT INTO goals (id, user_id, type, target_weight_kg, start_weight_kg, start_date, created_at, updated_at) VALUES (?, ?, 'lose', ?, 100, '2026-05-01', 't', 't')",
        )
        .run(userId, userId, targetKg)
      sqlite
        .prepare(
          "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at, weekly_summary) VALUES (?, ?, ?, 'p', 'a', 't', 1)",
        )
        .run(userId, userId, `https://fcm.googleapis.com/${userId}`)
    }

    // Sunday 20:00 in São Paulo.
    await runWeeklySummary(env, new Date("2026-06-07T23:00:00.000Z"), { send })

    expect(
      send.mock.calls.map(([device, payload]) => [
        device.endpoint,
        JSON.parse(payload).body,
      ]),
    ).toEqual([
      [
        "https://fcm.googleapis.com/ana",
        expect.stringMatching(/60\.0 kg\n5\.0 kg to/),
      ],
      [
        "https://fcm.googleapis.com/bia",
        expect.stringMatching(/90\.0 kg\n10\.0 kg to/),
      ],
    ])
  })

  it("reads, changes and ends only the caller's goal", async () => {
    const { ana, bia, request, sqlite } = setup()
    const putGoal = (cookie: string, targetWeightKg: number) =>
      request(cookie, "/api/goal", {
        body: JSON.stringify({ type: "lose", targetWeightKg }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      })
    const activeTargets = () =>
      sqlite
        .prepare(
          "SELECT user_id, target_weight_kg FROM goals WHERE end_date IS NULL ORDER BY user_id",
        )
        .all()

    expect((await putGoal(ana, 55)).status).toBe(200)
    expect(
      await readBody(await request(bia, "/api/goal"), "GET /api/goal", 200),
    ).toEqual({
      goal: null,
      minStart: { date: "2026-06-08", reason: "first_weight" },
      startReference: {
        weightKg: 90.5,
        bodyFatPercentage: null,
        musclePercentage: null,
        waistCm: null,
      },
    })
    expect(
      await readBody(await request(bia, "/api/goals"), "GET /api/goals", 200),
    ).toEqual({
      items: [],
    })
    expect((await request(bia, "/api/goal", { method: "DELETE" })).status).toBe(
      404,
    )

    // Same day, so each save overwrites its own user's goal in place
    expect((await putGoal(bia, 85)).status).toBe(200)
    expect((await putGoal(ana, 56)).status).toBe(200)
    expect(activeTargets()).toEqual([
      { target_weight_kg: 56, user_id: "ana" },
      { target_weight_kg: 85, user_id: "bia" },
    ])

    expect((await request(ana, "/api/goal", { method: "DELETE" })).status).toBe(
      200,
    )
    expect(activeTargets()).toEqual([{ target_weight_kg: 85, user_id: "bia" }])
  })

  it("serves each token's owner only their own measurements through /mcp", async () => {
    const { ana, bia, env, request } = setup()
    const createToken = async (cookie: string) =>
      readBody(
        await request(cookie, "/api/tokens", {
          body: JSON.stringify({ name: "Agente" }),
          headers: { "content-type": "application/json" },
          method: "POST",
        }),
        "POST /api/tokens",
        201,
      )
    const listWeights = async (token: string) => {
      const response = await app.request(
        "/mcp",
        {
          body: JSON.stringify({
            id: 1,
            jsonrpc: "2.0",
            method: "tools/call",
            params: { arguments: {}, name: "list_measurements" },
          }),
          headers: {
            accept: "application/json, text/event-stream",
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          method: "POST",
        },
        env,
      )
      const frame = (await response.text())
        .split("\n")
        .find((line) => line.startsWith("data:"))!
      const body = JSON.parse(frame.slice(5)) as {
        result: {
          structuredContent: { items: { date: string; weightKg: number }[] }
        }
      }

      return body.result.structuredContent.items.map((item) => [
        item.date,
        item.weightKg,
      ])
    }
    const anaToken = await createToken(ana)
    const biaToken = await createToken(bia)

    expect(await listWeights(anaToken.token)).toEqual([["2026-06-08", 60]])
    expect(await listWeights(biaToken.token)).toEqual([
      ["2026-06-08", 90],
      ["2026-06-09", 91],
    ])
  })

  it("totals only the token owner's water through the collector", async () => {
    const { ana, bia, env, insertWaterLog, request } = setup()

    insertWaterLog("ana", "2026-06-08", 500)
    insertWaterLog("bia", "2026-06-08", 900)

    for (const [cookie, totalMl] of [
      [ana, 500],
      [bia, 900],
    ] as const) {
      const { token } = await readBody(
        await request(cookie, "/api/tokens", {
          body: JSON.stringify({ name: "Agente" }),
          headers: { "content-type": "application/json" },
          method: "POST",
        }),
        "POST /api/tokens",
        201,
      )
      const response = await app.request(
        "/api/collector/water",
        { headers: { authorization: `Bearer ${token}` } },
        env,
      )

      expect(
        (await readBody(response, "GET /api/collector/water", 200)).items,
      ).toEqual([{ date: "2026-06-08", totalMl }])
    }
  })

  it("keeps water containers and logs apart, even under the same ids", async () => {
    const { ana, bia, request } = setup()
    const send = (
      cookie: string,
      method: string,
      path: string,
      body?: unknown,
    ) =>
      request(cookie, path, {
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: { "content-type": "application/json" },
        method,
      })
    const log = { amountMl: 500, loggedAt: "2026-06-10T11:00:00.000Z" }

    await send(ana, "PATCH", "/api/me", { waterEnabled: true })
    await send(ana, "PUT", "/api/water/logs/same-id", log)

    const biaToday = async () =>
      readBody(
        await request(bia, "/api/water/today"),
        "GET /api/water/today",
        200,
      )
    const biaContainers = await readBody(
      await request(bia, "/api/water/containers"),
      "GET /api/water/containers",
      200,
    )

    expect(biaContainers.items).toEqual([])
    expect((await biaToday()).logs).toEqual([])

    // The same id is Bia's own log, and deleting hers leaves Ana's.
    await send(bia, "PUT", "/api/water/logs/same-id", { ...log, amountMl: 200 })
    await send(bia, "DELETE", "/api/water/logs/same-id")

    const anaToday = await readBody(
      await request(ana, "/api/water/today"),
      "GET /api/water/today",
      200,
    )

    expect(anaToday.totalMl).toBe(500)
    expect((await biaToday()).totalMl).toBe(0)
  })
})
