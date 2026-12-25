import { DrizzleQueryError } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vitest"

import { runDailyReminder } from "../../apps/api/src/features/reminders/daily-reminder"
import type { WebPushResult } from "../../apps/api/src/features/push/web-push"
import { createTestEnv } from "./test-env"

// 10:00 UTC is 07:00 in São Paulo (the fallback zone) and 19:00 in Tokyo.
const NOW = new Date("2026-06-10T10:00:00.000Z")

function setup() {
  const testEnv = createTestEnv()
  const send = vi.fn<
    (device: { endpoint: string }, payload: string) => Promise<WebPushResult>
  >(async () => ({ status: "ok" }))
  const log = vi.fn()
  const addDevice = (userId: string, name: string) =>
    testEnv.sqlite
      .prepare(
        "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, 'p', 'a', 't')",
      )
      .run(
        `${userId}-${name}`,
        userId,
        `https://fcm.googleapis.com/${userId}/${name}`,
      )
  const endpointsLeft = () =>
    (
      testEnv.sqlite
        .prepare("SELECT endpoint FROM push_subscriptions ORDER BY endpoint")
        .all() as Array<{ endpoint: string }>
    ).map((row) => row.endpoint)
  const run = () => runDailyReminder(testEnv.env, NOW, { log, send })

  return { ...testEnv, addDevice, endpointsLeft, log, run, send }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("runDailyReminder", () => {
  it.each([
    ["en", "Time to log today's measurement!"],
    ["pt-BR", "Hora de registrar sua medição de hoje!"],
    ["es", "¡Es hora de registrar tu medición de hoy!"],
  ])("writes the notification in %s", async (language, body) => {
    const { addDevice, createUser, run, send, sqlite } = setup()

    createUser("ana", "ana", { reminderTime: "07:00" })
    sqlite.prepare("UPDATE users SET language = ?").run(language)
    addDevice("ana", "phone")
    await run()

    expect(JSON.parse(send.mock.calls[0]?.[1] ?? "").body).toBe(body)
  })

  it("sends one push per device of a due user", async () => {
    const { addDevice, createUser, run, send } = setup()

    createUser("ana", "ana", { reminderTime: "07:00" })
    addDevice("ana", "phone")
    addDevice("ana", "tablet")
    await run()

    expect(send.mock.calls.map(([device]) => device.endpoint)).toEqual([
      "https://fcm.googleapis.com/ana/phone",
      "https://fcm.googleapis.com/ana/tablet",
    ])
    expect(JSON.parse(send.mock.calls[0]?.[1] ?? "")).toEqual({
      body: "Hora de registrar sua medição de hoje!",
      title: "Weekilo",
    })
  })

  it("sends nothing when the reminder time doesn't match", async () => {
    const { addDevice, createUser, run, send } = setup()

    createUser("ana", "ana", { reminderTime: "07:01" })
    addDevice("ana", "phone")
    await run()

    expect(send).not.toHaveBeenCalled()
  })

  it("skips a device that has the daily reminder off", async () => {
    const { addDevice, createUser, run, send, sqlite } = setup()

    createUser("ana", "ana", { reminderTime: "07:00" })
    addDevice("ana", "phone")
    sqlite
      .prepare(
        "UPDATE push_subscriptions SET daily_reminder = 0, water_reminder = 1",
      )
      .run()
    await run()

    expect(send).not.toHaveBeenCalled()
  })

  it("skips a user who already logged the local date", async () => {
    const { addDevice, createUser, insertMeasurement, run, send } = setup()

    createUser("ana", "ana", { reminderTime: "07:00" })
    createUser("bia", "bia", { reminderTime: "07:00" })
    addDevice("ana", "phone")
    addDevice("bia", "phone")
    insertMeasurement("ana", { date: "2026-06-10", weight_kg: 60 })
    // Yesterday's record doesn't count.
    insertMeasurement("bia", { date: "2026-06-09", weight_kg: 60 })
    await run()

    expect(send.mock.calls.map(([device]) => device.endpoint)).toEqual([
      "https://fcm.googleapis.com/bia/phone",
    ])
  })

  it("checks the local date in the user's zone", async () => {
    const { addDevice, createUser, insertMeasurement, run, send, sqlite } =
      setup()

    // 10:00 UTC is already 19:00 on 2026-06-10 in Tokyo, and the reminder there is 19:00.
    createUser("ana", "ana", { reminderTime: "19:00" })
    sqlite.prepare("UPDATE users SET time_zone = 'Asia/Tokyo'").run()
    addDevice("ana", "phone")
    insertMeasurement("ana", { date: "2026-06-09", weight_kg: 60 })
    await run()

    expect(send).toHaveBeenCalledTimes(1)
  })

  it("ignores a due user with no subscription and a subscriber with no reminder time", async () => {
    const { addDevice, createUser, run, send } = setup()

    createUser("ana", "ana", { reminderTime: "07:00" })
    createUser("bia", "bia")
    addDevice("bia", "phone")
    await run()

    expect(send).not.toHaveBeenCalled()
  })

  it.each([404, 410])(
    "deletes the subscription the push service reports gone (%i)",
    async () => {
      const { addDevice, createUser, endpointsLeft, run, send } = setup()

      createUser("ana", "ana", { reminderTime: "07:00" })
      addDevice("ana", "old")
      addDevice("ana", "new")
      send.mockImplementation(async (device) =>
        device.endpoint.endsWith("/old")
          ? { status: "gone" }
          : { status: "ok" },
      )
      await run()

      expect(endpointsLeft()).toEqual(["https://fcm.googleapis.com/ana/new"])
    },
  )

  it("logs another failure with the job name, keeps the subscription and doesn't retry", async () => {
    const { addDevice, createUser, endpointsLeft, log, run, send } = setup()

    createUser("ana", "ana", { reminderTime: "07:00" })
    addDevice("ana", "phone")
    send.mockResolvedValue({
      error: "Push service responded 500: oops",
      httpStatus: 500,
      status: "failed",
    })
    await run()

    expect(send).toHaveBeenCalledTimes(1)
    expect(endpointsLeft()).toHaveLength(1)
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        error: "Push service responded 500: oops",
        job: "daily-reminder",
      }),
    )
  })

  it("keeps serving other users when one send throws", async () => {
    const { addDevice, createUser, log, run, send } = setup()

    createUser("ana", "ana", { reminderTime: "07:00" })
    createUser("bia", "bia", { reminderTime: "07:00" })
    addDevice("ana", "phone")
    addDevice("bia", "phone")
    send.mockImplementation(async (device) => {
      if (device.endpoint.includes("/ana/")) {
        throw new Error("boom")
      }

      return { status: "ok" }
    })
    await run()

    expect(send).toHaveBeenCalledTimes(2)
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        error: { name: "Error" },
        job: "daily-reminder",
      }),
    )
  })

  it("skips a user whose stored zone Intl can't read and still serves the others", async () => {
    const { addDevice, createUser, log, run, send, sqlite } = setup()

    createUser("ana", "ana", { reminderTime: "07:00" })
    createUser("bia", "bia", { reminderTime: "07:00" })
    sqlite
      .prepare("UPDATE users SET time_zone = 'Mars/Olympus' WHERE id = 'ana'")
      .run()
    addDevice("ana", "phone")
    addDevice("bia", "phone")
    await run()

    expect(send.mock.calls.map(([device]) => device.endpoint)).toEqual([
      "https://fcm.googleapis.com/bia/phone",
    ])
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ job: "daily-reminder", userId: "ana" }),
    )
  })

  it("logs a failed query without its bound parameters", async () => {
    const { addDevice, createUser, log, run, send } = setup()

    createUser("ana", "ana", { reminderTime: "07:00" })
    addDevice("ana", "phone")
    send.mockRejectedValue(
      new DrizzleQueryError("delete from push_subscriptions", [
        "secret-endpoint",
      ]),
    )
    await run()

    expect(log).toHaveBeenCalledWith({
      error: { name: "Error", query: "delete from push_subscriptions" },
      job: "daily-reminder",
      userId: expect.any(String),
    })
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret-endpoint")
  })
})
