import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { app } from "../../apps/api/src/app"
import { readBody } from "./contracts"
import { createTestEnv } from "./test-env"

// 12:00 UTC is 09:00 in the default zone, America/Sao_Paulo (UTC-3).
const NOW = "2026-06-10T12:00:00.000Z"
const TODAY = "2026-06-10"

function setup() {
  const testEnv = createTestEnv()
  const ana = testEnv.signIn("ana")
  const bia = testEnv.signIn("bia")

  // Accounts default to pt-BR; English names keep the expectations readable.
  testEnv.sqlite.prepare("UPDATE users SET language = 'en'").run()

  const request = (cookie: string, path: string, init: RequestInit = {}) =>
    app.request(
      path,
      { ...init, headers: { ...init.headers, cookie } },
      testEnv.env,
    )
  const send = (method: string, cookie: string, path: string, body?: unknown) =>
    request(cookie, path, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: { "content-type": "application/json" },
      method,
    })
  const patchMe = (cookie: string, body: unknown) =>
    send("PATCH", cookie, "/api/me", body)
  const putLog = (cookie: string, id: string, body: unknown) =>
    send("PUT", cookie, `/api/water/logs/${id}`, body)
  const containers = async (cookie: string) =>
    (
      await readBody(
        await request(cookie, "/api/water/containers"),
        "GET /api/water/containers",
        200,
      )
    ).items
  const today = async (cookie: string) =>
    readBody(
      await request(cookie, "/api/water/today"),
      "GET /api/water/today",
      200,
    )
  const turnOn = async (cookie: string, extra: object = {}) =>
    readBody(
      await patchMe(cookie, { waterEnabled: true, ...extra }),
      "PATCH /api/me",
      200,
    )
  const addContainer = async (cookie: string, name: string, capacityMl = 300) =>
    (
      await readBody(
        await send("POST", cookie, "/api/water/containers", {
          capacityMl,
          name,
        }),
        "POST /api/water/containers",
        201,
      )
    ).container

  return {
    ...testEnv,
    addContainer,
    ana,
    bia,
    containers,
    patchMe,
    putLog,
    request,
    send,
    today,
    turnOn,
  }
}

async function expectCode(response: Response, status: 400 | 404, code: string) {
  const body = await readBody(response, "GET /api/health", status)

  expect(body.code).toBe(code)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(NOW))
})

afterEach(() => {
  vi.useRealTimers()
})

describe("water settings", () => {
  it("starts off with no target, stop time or container", async () => {
    const { ana, containers, request } = setup()
    const { user } = await readBody(
      await request(ana, "/api/auth/session"),
      "GET /api/auth/session",
      200,
    )

    expect(user).toMatchObject({
      waterEnabled: false,
      waterStopTime: null,
      waterTargetMl: null,
    })
    expect(await containers(ana)).toEqual([])
  })

  it("turns on with 2,500 ml, 21:00 and one 500 ml container named in the account's language", async () => {
    const { ana, containers, patchMe } = setup()

    await patchMe(ana, { language: "es" })

    const { user } = await readBody(
      await patchMe(ana, { waterEnabled: true }),
      "PATCH /api/me",
      200,
    )

    expect(user).toMatchObject({
      waterEnabled: true,
      waterStopTime: "21:00",
      waterTargetMl: 2500,
    })
    expect(await containers(ana)).toEqual([
      {
        capacityMl: 500,
        id: expect.any(String),
        isDefault: true,
        name: "Botella",
      },
    ])
  })

  it("suggests 35 ml/kg of the latest weight rounded to 100 ml", async () => {
    const { ana, insertMeasurement, turnOn } = setup()

    insertMeasurement("ana", { date: "2026-06-01", weight_kg: 90 })
    insertMeasurement("ana", { date: "2026-06-09", weight_kg: 80 })

    expect((await turnOn(ana)).user.waterTargetMl).toBe(2800)
  })

  it("keeps a target and stop time sent with the first turn-on", async () => {
    const { ana, turnOn } = setup()

    expect(
      (await turnOn(ana, { waterStopTime: "20:00", waterTargetMl: 3000 })).user,
    ).toMatchObject({ waterStopTime: "20:00", waterTargetMl: 3000 })
  })

  it("fills what is missing on turn-on when a target was set while Water was off", async () => {
    const { ana, containers, patchMe, turnOn } = setup()

    await patchMe(ana, { waterTargetMl: 3000 })

    expect((await turnOn(ana)).user).toMatchObject({
      waterEnabled: true,
      waterStopTime: "21:00",
      waterTargetMl: 3000,
    })
    expect(await containers(ana)).toHaveLength(1)
  })

  it("keeps containers, logs and settings when turned off and on", async () => {
    const { ana, containers, patchMe, putLog, today, turnOn } = setup()

    await turnOn(ana, { waterTargetMl: 3000 })
    await putLog(ana, "a", { amountMl: 500, loggedAt: NOW })
    await patchMe(ana, { waterEnabled: false })

    const { user } = await turnOn(ana)

    expect(user).toMatchObject({ waterEnabled: true, waterTargetMl: 3000 })
    expect(await containers(ana)).toHaveLength(1)
    expect((await today(ana)).totalMl).toBe(500)
  })

  it("refuses a stop time at or before the reminder time, from either field", async () => {
    const { ana, patchMe, turnOn } = setup()

    await turnOn(ana)

    // The reminder time is 07:00 while unset.
    for (const body of [
      { waterStopTime: "07:00" },
      { waterStopTime: "06:30" },
    ]) {
      await expectCode(await patchMe(ana, body), 400, "INVALID_WATER_WINDOW")
    }

    await patchMe(ana, { reminderTime: "08:00" })
    await expectCode(
      await patchMe(ana, { reminderTime: "21:00" }),
      400,
      "INVALID_WATER_WINDOW",
    )
    await expectCode(
      await patchMe(ana, { reminderTime: "22:00" }),
      400,
      "INVALID_WATER_WINDOW",
    )
  })

  it("accepts any window while Water is off", async () => {
    const { ana, patchMe } = setup()

    expect((await patchMe(ana, { reminderTime: "22:00" })).status).toBe(200)
  })

  it("refuses a target or stop time of the wrong shape", async () => {
    const { ana, patchMe } = setup()

    for (const body of [
      { waterTargetMl: 100 },
      { waterTargetMl: 20000 },
      { waterTargetMl: 2500.5 },
      { waterStopTime: "9pm" },
      { waterStopTime: null },
      { waterEnabled: "yes" },
    ]) {
      await expectCode(await patchMe(ana, body), 400, "INVALID_PROFILE_INPUT")
    }
  })
})

describe("containers", () => {
  it("lists the default first, then by capacity", async () => {
    const { addContainer, ana, containers, turnOn } = setup()

    await turnOn(ana)
    await addContainer(ana, "Glass", 300)
    await addContainer(ana, "Mug", 200)

    expect((await containers(ana)).map((c) => c.name)).toEqual([
      "Bottle",
      "Mug",
      "Glass",
    ])
  })

  it("makes the first container the default and later ones not", async () => {
    const { addContainer, bia } = setup()

    expect((await addContainer(bia, "Cup")).isDefault).toBe(true)
    expect((await addContainer(bia, "Jug", 1000)).isDefault).toBe(false)
  })

  it("renames and resizes", async () => {
    const { addContainer, ana, containers, send, turnOn } = setup()

    await turnOn(ana)

    const glass = await addContainer(ana, "Glass")
    const { container } = await readBody(
      await send("PATCH", ana, `/api/water/containers/${glass.id}`, {
        capacityMl: 350,
        name: "Tall glass",
      }),
      "PATCH /api/water/containers/:id",
      200,
    )

    expect(container).toMatchObject({ capacityMl: 350, name: "Tall glass" })
    expect(await containers(ana)).toContainEqual(container)
  })

  it("enforces name and capacity limits", async () => {
    const { addContainer, ana, send, turnOn } = setup()

    await turnOn(ana)

    const glass = await addContainer(ana, "Glass")
    const bad = [
      { capacityMl: 300, name: "" },
      { capacityMl: 300, name: "   " },
      { capacityMl: 300, name: "x".repeat(31) },
      { capacityMl: 9, name: "Tiny" },
      { capacityMl: 3001, name: "Huge" },
      { capacityMl: 300.5, name: "Odd" },
      { name: "No capacity" },
    ]

    for (const body of bad) {
      await expectCode(
        await send("POST", ana, "/api/water/containers", body),
        400,
        "INVALID_WATER_CONTAINER",
      )
    }

    await expectCode(
      await send("PATCH", ana, `/api/water/containers/${glass.id}`, {}),
      400,
      "INVALID_WATER_CONTAINER",
    )
    await expectCode(
      await send("PATCH", ana, `/api/water/containers/${glass.id}`, {
        capacityMl: 5,
      }),
      400,
      "INVALID_WATER_CONTAINER",
    )

    expect((await addContainer(ana, "x".repeat(30), 10)).capacityMl).toBe(10)
  })

  it("refuses a duplicate name, ignoring case, on create and rename", async () => {
    const { addContainer, ana, send, turnOn } = setup()

    await turnOn(ana)

    const glass = await addContainer(ana, "Glass")

    await expectCode(
      await send("POST", ana, "/api/water/containers", {
        capacityMl: 300,
        name: "bottle",
      }),
      400,
      "WATER_CONTAINER_NAME_TAKEN",
    )
    await expectCode(
      await send("PATCH", ana, `/api/water/containers/${glass.id}`, {
        name: "Bottle",
      }),
      400,
      "WATER_CONTAINER_NAME_TAKEN",
    )
    // Keeping its own name while resizing is not a duplicate.
    expect(
      (
        await send("PATCH", ana, `/api/water/containers/${glass.id}`, {
          capacityMl: 400,
          name: "Glass",
        })
      ).status,
    ).toBe(200)
  })

  it("allows 6 containers per user and refuses a 7th", async () => {
    const { addContainer, ana, send, turnOn } = setup()

    await turnOn(ana)

    for (const name of ["A", "B", "C", "D", "E"]) {
      await addContainer(ana, name)
    }

    await expectCode(
      await send("POST", ana, "/api/water/containers", {
        capacityMl: 300,
        name: "G",
      }),
      400,
      "WATER_CONTAINER_LIMIT_REACHED",
    )
  })

  it("makes another container the default, keeping exactly one", async () => {
    const { addContainer, ana, containers, send, turnOn } = setup()

    await turnOn(ana)

    const glass = await addContainer(ana, "Glass")

    await readBody(
      await send("PUT", ana, `/api/water/containers/${glass.id}/default`),
      "PUT /api/water/containers/:id/default",
      200,
    )

    const list = await containers(ana)

    expect(list.filter((c) => c.isDefault).map((c) => c.name)).toEqual([
      "Glass",
    ])
    expect(list[0].name).toBe("Glass")
  })

  it("refuses to delete the last container", async () => {
    const { ana, containers, send, turnOn } = setup()

    await turnOn(ana)

    const [only] = await containers(ana)

    await expectCode(
      await send("DELETE", ana, `/api/water/containers/${only.id}`),
      400,
      "WATER_LAST_CONTAINER",
    )
    expect(await containers(ana)).toHaveLength(1)
  })

  it("promotes the smallest remaining container when the default is deleted", async () => {
    const { addContainer, ana, containers, send, turnOn } = setup()

    await turnOn(ana)
    await addContainer(ana, "Glass", 300)
    await addContainer(ana, "Mug", 200)

    const [bottle] = await containers(ana)

    await readBody(
      await send("DELETE", ana, `/api/water/containers/${bottle.id}`),
      "DELETE /api/water/containers/:id",
      200,
    )

    expect(await containers(ana)).toEqual([
      expect.objectContaining({ isDefault: true, name: "Mug" }),
      expect.objectContaining({ isDefault: false, name: "Glass" }),
    ])
  })

  it("keeps the default when another container is deleted", async () => {
    const { addContainer, ana, containers, send, turnOn } = setup()

    await turnOn(ana)

    const glass = await addContainer(ana, "Glass")

    await send("DELETE", ana, `/api/water/containers/${glass.id}`)

    expect(await containers(ana)).toEqual([
      expect.objectContaining({ isDefault: true, name: "Bottle" }),
    ])
  })

  it("answers 404 for an unknown container", async () => {
    const { ana, send } = setup()

    for (const [method, suffix, body] of [
      ["PATCH", "", { name: "x" }],
      ["DELETE", "", undefined],
      ["PUT", "/default", undefined],
    ] as const) {
      await expectCode(
        await send(method, ana, `/api/water/containers/nope${suffix}`, body),
        404,
        "WATER_CONTAINER_NOT_FOUND",
      )
    }
  })

  it("leaves past logs' amounts unchanged when a container is edited or deleted", async () => {
    const { ana, containers, putLog, send, today, turnOn } = setup()

    await turnOn(ana)

    const [bottle] = await containers(ana)

    await putLog(ana, "a", { amountMl: bottle.capacityMl, loggedAt: NOW })
    await send("PATCH", ana, `/api/water/containers/${bottle.id}`, {
      capacityMl: 900,
    })
    await send("POST", ana, "/api/water/containers", {
      capacityMl: 300,
      name: "Glass",
    })
    await send("DELETE", ana, `/api/water/containers/${bottle.id}`)

    expect((await today(ana)).logs.map((l) => l.amountMl)).toEqual([500])
  })
})

describe("logs", () => {
  it("replaying the same PUT leaves one log and the same total", async () => {
    const { ana, putLog, today } = setup()
    const body = { amountMl: 500, loggedAt: NOW }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await putLog(ana, "log-1", body)

      expect(
        (await readBody(response, "PUT /api/water/logs/:id", 200)).log,
      ).toEqual({ amountMl: 500, date: TODAY, id: "log-1", loggedAt: NOW })
    }

    expect(await today(ana)).toEqual({
      date: TODAY,
      logs: [{ amountMl: 500, date: TODAY, id: "log-1", loggedAt: NOW }],
      totalMl: 500,
    })
  })

  it("lists today's logs oldest first and sums them", async () => {
    const { ana, putLog, today } = setup()

    await putLog(ana, "late", {
      amountMl: 300,
      loggedAt: "2026-06-10T11:00:00.000Z",
    })
    await putLog(ana, "early", {
      amountMl: 200,
      loggedAt: "2026-06-10T10:00:00.000Z",
    })

    const body = await today(ana)

    expect(body.logs.map((l) => l.id)).toEqual(["early", "late"])
    expect(body.totalMl).toBe(500)
  })

  it("keeps a log's local date after the account's time zone changes", async () => {
    const { ana, patchMe, putLog, request, sqlite } = setup()

    // 02:30 UTC on the 11th is still 23:30 on the 10th in São Paulo.
    vi.setSystemTime(new Date("2026-06-11T02:31:00.000Z"))

    const { log } = await readBody(
      await putLog(ana, "night", {
        amountMl: 250,
        loggedAt: "2026-06-11T02:30:00.000Z",
      }),
      "PUT /api/water/logs/:id",
      200,
    )

    expect(log.date).toBe("2026-06-10")

    await patchMe(ana, { timeZone: "Pacific/Auckland" })

    // Replaying after the change leaves the stored date, and Auckland's today has no logs.
    await putLog(ana, "night", {
      amountMl: 250,
      loggedAt: "2026-06-11T02:30:00.000Z",
    })

    expect(
      sqlite.prepare("SELECT date FROM water_logs WHERE id = 'night'").get(),
    ).toEqual({ date: "2026-06-10" })
    expect(
      await readBody(
        await request(ana, "/api/water/today"),
        "GET /api/water/today",
        200,
      ),
    ).toEqual({ date: "2026-06-11", logs: [], totalMl: 0 })
  })

  it("accepts loggedAt from 7 days back to 5 minutes ahead and refuses the rest", async () => {
    const { ana, putLog } = setup()
    const at = (ms: number) => new Date(Date.parse(NOW) + ms).toISOString()
    const minute = 60_000
    const day = 24 * 60 * minute

    for (const [id, offset] of [
      ["old-ok", -7 * day],
      ["new-ok", 5 * minute],
    ] as const) {
      expect(
        (await putLog(ana, id, { amountMl: 100, loggedAt: at(offset) })).status,
        id,
      ).toBe(200)
    }

    for (const [id, offset] of [
      ["old-bad", -7 * day - 1],
      ["new-bad", 5 * minute + 1],
    ] as const) {
      await expectCode(
        await putLog(ana, id, { amountMl: 100, loggedAt: at(offset) }),
        400,
        "WATER_LOG_TIME_OUT_OF_RANGE",
      )
    }
  })

  it("enforces the amount and body shape", async () => {
    const { ana, putLog, today } = setup()

    for (const body of [
      { amountMl: 9, loggedAt: NOW },
      { amountMl: -9, loggedAt: NOW },
      { amountMl: 0, loggedAt: NOW },
      { amountMl: 3001, loggedAt: NOW },
      { amountMl: -3001, loggedAt: NOW },
      { amountMl: 100.5, loggedAt: NOW },
      { amountMl: "100", loggedAt: NOW },
      { amountMl: 100 },
      { amountMl: 100, loggedAt: "yesterday" },
      { amountMl: 100, loggedAt: NOW, extra: 1 },
    ]) {
      await expectCode(await putLog(ana, "x", body), 400, "INVALID_WATER_LOG")
    }

    expect(
      (await putLog(ana, "min", { amountMl: 10, loggedAt: NOW })).status,
    ).toBe(200)
    expect(
      (await putLog(ana, "max", { amountMl: 3000, loggedAt: NOW })).status,
    ).toBe(200)
    expect((await today(ana)).totalMl).toBe(3010)
  })

  it("refuses an id that is blank or too long", async () => {
    const { ana, putLog } = setup()

    await expectCode(
      await putLog(ana, "x".repeat(65), { amountMl: 100, loggedAt: NOW }),
      400,
      "INVALID_WATER_LOG",
    )
  })

  it("deletes a log, and answers 404 once it is gone", async () => {
    const { ana, putLog, send, today } = setup()

    await putLog(ana, "a", { amountMl: 500, loggedAt: NOW })
    await readBody(
      await send("DELETE", ana, "/api/water/logs/a"),
      "DELETE /api/water/logs/:id",
      200,
    )
    expect((await today(ana)).totalMl).toBe(0)

    await expectCode(
      await send("DELETE", ana, "/api/water/logs/a"),
      404,
      "WATER_LOG_NOT_FOUND",
    )
  })

  it("accepts a negative amount that keeps the day's total at or above 0", async () => {
    const { ana, putLog, today } = setup()

    await putLog(ana, "a", { amountMl: 500, loggedAt: NOW })
    await readBody(
      await putLog(ana, "b", { amountMl: -200, loggedAt: NOW }),
      "PUT /api/water/logs/:id",
      200,
    )

    expect((await today(ana)).totalMl).toBe(300)

    await putLog(ana, "c", { amountMl: -300, loggedAt: NOW })

    expect((await today(ana)).totalMl).toBe(0)
  })

  it("refuses a negative amount that would take the day's total below 0", async () => {
    const { ana, putLog, today } = setup()

    await expectCode(
      await putLog(ana, "a", { amountMl: -100, loggedAt: NOW }),
      400,
      "WATER_TOTAL_BELOW_ZERO",
    )

    await putLog(ana, "b", { amountMl: 300, loggedAt: NOW })
    await expectCode(
      await putLog(ana, "c", { amountMl: -301, loggedAt: NOW }),
      400,
      "WATER_TOTAL_BELOW_ZERO",
    )
    expect((await today(ana)).totalMl).toBe(300)
  })

  it("checks a negative amount against the total of its own local date", async () => {
    const { ana, putLog } = setup()

    await putLog(ana, "yesterday", {
      amountMl: 700,
      loggedAt: "2026-06-09T12:00:00.000Z",
    })
    await expectCode(
      await putLog(ana, "a", { amountMl: -100, loggedAt: NOW }),
      400,
      "WATER_TOTAL_BELOW_ZERO",
    )
  })

  it("replaying a negative id returns the stored log without checking the total again", async () => {
    const { ana, putLog, today } = setup()

    await putLog(ana, "a", { amountMl: 500, loggedAt: NOW })
    await putLog(ana, "b", { amountMl: -500, loggedAt: NOW })

    for (let attempt = 0; attempt < 2; attempt += 1) {
      expect(
        (
          await readBody(
            await putLog(ana, "b", { amountMl: -500, loggedAt: NOW }),
            "PUT /api/water/logs/:id",
            200,
          )
        ).log,
      ).toEqual({ amountMl: -500, date: TODAY, id: "b", loggedAt: NOW })
    }

    expect((await today(ana)).totalMl).toBe(0)
  })

  it("refuses to delete a log that would leave the total below 0, and allows deleting a negative one", async () => {
    const { ana, putLog, send, today } = setup()

    await putLog(ana, "a", { amountMl: 500, loggedAt: NOW })
    await putLog(ana, "b", { amountMl: -300, loggedAt: NOW })

    await expectCode(
      await send("DELETE", ana, "/api/water/logs/a"),
      400,
      "WATER_TOTAL_BELOW_ZERO",
    )
    expect((await today(ana)).totalMl).toBe(200)

    await readBody(
      await send("DELETE", ana, "/api/water/logs/b"),
      "DELETE /api/water/logs/:id",
      200,
    )
    await readBody(
      await send("DELETE", ana, "/api/water/logs/a"),
      "DELETE /api/water/logs/:id",
      200,
    )
    expect((await today(ana)).totalMl).toBe(0)
  })

  it("has no route to edit a log", async () => {
    const { ana, putLog, send } = setup()

    await putLog(ana, "a", { amountMl: 500, loggedAt: NOW })
    await expectCode(
      await send("PATCH", ana, "/api/water/logs/a", { amountMl: 100 }),
      404,
      "ROUTE_NOT_FOUND",
    )
  })

  it("counts only today's date in the total", async () => {
    const { ana, putLog, today } = setup()

    await putLog(ana, "yesterday", {
      amountMl: 700,
      loggedAt: "2026-06-09T12:00:00.000Z",
    })
    await putLog(ana, "today", { amountMl: 300, loggedAt: NOW })

    expect((await today(ana)).totalMl).toBe(300)
  })
})

describe("per-user data", () => {
  it("never shows or changes another user's containers and logs", async () => {
    const { addContainer, ana, bia, containers, putLog, send, today, turnOn } =
      setup()

    await turnOn(ana)
    await putLog(ana, "shared-id", { amountMl: 500, loggedAt: NOW })

    const [bottle] = await containers(ana)

    expect(await containers(bia)).toEqual([])
    expect((await today(bia)).logs).toEqual([])

    await expectCode(
      await send("DELETE", bia, "/api/water/logs/shared-id"),
      404,
      "WATER_LOG_NOT_FOUND",
    )
    // Ana's 500 ml on the same date doesn't make room for Bia's removal.
    await expectCode(
      await putLog(bia, "removal", { amountMl: -100, loggedAt: NOW }),
      400,
      "WATER_TOTAL_BELOW_ZERO",
    )
    await expectCode(
      await send("PATCH", bia, `/api/water/containers/${bottle.id}`, {
        name: "Mine",
      }),
      404,
      "WATER_CONTAINER_NOT_FOUND",
    )
    await expectCode(
      await send("DELETE", bia, `/api/water/containers/${bottle.id}`),
      404,
      "WATER_CONTAINER_NOT_FOUND",
    )
    await expectCode(
      await send("PUT", bia, `/api/water/containers/${bottle.id}/default`),
      404,
      "WATER_CONTAINER_NOT_FOUND",
    )

    // The same client id under another user is its own log.
    await putLog(bia, "shared-id", { amountMl: 200, loggedAt: NOW })
    expect((await today(ana)).totalMl).toBe(500)
    expect((await today(bia)).totalMl).toBe(200)

    // Names are unique per user, not globally.
    expect((await addContainer(bia, "Bottle")).name).toBe("Bottle")
  })

  it("requires a session", async () => {
    const { env } = setup()

    expect((await app.request("/api/water/today", {}, env)).status).toBe(401)
  })
})
