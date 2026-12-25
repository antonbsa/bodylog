import { describe, expect, it, vi } from "vitest"

import type { WebPushResult } from "../../apps/api/src/features/push/web-push"
import { runWeeklySummary } from "../../apps/api/src/features/reminders/weekly-summary"
import { createTestEnv } from "./test-env"

// Sunday 20:00 in São Paulo (the fallback zone, UTC-3), closing the week of June 1 to 7.
const SUNDAY = "2026-06-07T23:00:00.000Z"

type Goal = { endDate?: string }

function setup() {
  const testEnv = createTestEnv()
  const send = vi.fn<
    (device: { endpoint: string }, payload: string) => Promise<WebPushResult>
  >(async () => ({ status: "ok" }))
  const log = vi.fn()
  const addDevice = (userId: string, name = "phone", weekly = true) =>
    testEnv.sqlite
      .prepare(
        "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at, daily_reminder, weekly_summary) VALUES (?, ?, ?, 'p', 'a', 't', 1, ?)",
      )
      .run(
        `${userId}-${name}`,
        userId,
        `https://fcm.googleapis.com/${userId}/${name}`,
        weekly ? 1 : 0,
      )
  /** An active "lose" goal from 80 to 70 kg without a pace, unless told otherwise. */
  const addGoal = (userId: string, goal: Goal = {}) =>
    testEnv.sqlite
      .prepare(
        `INSERT INTO goals (id, user_id, type, target_weight_kg, start_weight_kg, start_date, end_date, created_at, updated_at)
         VALUES (?, ?, 'lose', 70, 80, ?, ?, 't', 't')`,
      )
      .run(`${userId}-goal`, userId, "2026-05-01", goal.endDate ?? null)
  const weigh = (userId: string, date: string, weightKg: number) =>
    testEnv.sqlite
      .prepare(
        "INSERT INTO measurements (id, user_id, date, weight_kg, created_at, updated_at) VALUES (?, ?, ?, ?, 't', 't')",
      )
      .run(crypto.randomUUID(), userId, date, weightKg)
  /** An eligible account in English. */
  const addAccount = (
    userId: string,
    options: { goal?: Goal; timeZone?: string } = {},
  ) => {
    testEnv.createUser(userId, userId, { reminderTime: "07:00" })
    testEnv.sqlite
      .prepare("UPDATE users SET language = 'en', time_zone = ? WHERE id = ?")
      .run(options.timeZone ?? null, userId)
    addGoal(userId, options.goal)
    weigh(userId, "2026-06-03", 74)
    addDevice(userId)
  }
  const run = (now = SUNDAY) =>
    runWeeklySummary(testEnv.env, new Date(now), { log, send })
  const endpointsSent = () => send.mock.calls.map(([device]) => device.endpoint)
  const payload = () => JSON.parse(send.mock.calls[0]?.[1] ?? "null")

  return {
    ...testEnv,
    addAccount,
    addDevice,
    endpointsSent,
    log,
    payload,
    run,
    send,
    weigh,
  }
}

describe("runWeeklySummary", () => {
  it("sends one summary to each device with it on", async () => {
    const { addAccount, addDevice, endpointsSent, payload, run } = setup()

    addAccount("ana")
    addDevice("ana", "tablet", false)
    await run()

    expect(endpointsSent()).toEqual(["https://fcm.googleapis.com/ana/phone"])
    expect(payload()).toEqual({
      body: "Average weight 74.0 kg\n4.0 kg to your goal. One step at a time!",
      title: expect.stringMatching(/^Your week: Jun 1\s–\s7$/),
      type: "weekly",
    })
  })

  it("writes the summary in the account's units", async () => {
    const { addAccount, payload, run, sqlite } = setup()

    addAccount("ana")
    sqlite.exec(
      "UPDATE users SET weight_unit = 'lb', length_unit = 'in' WHERE id = 'ana'",
    )
    sqlite.exec("UPDATE goals SET target_waist_cm = 80 WHERE user_id = 'ana'")
    sqlite.exec("UPDATE measurements SET waist_cm = 90 WHERE user_id = 'ana'")
    await run()

    expect(payload().body.split("\n")).toEqual([
      "Average weight 163.1 lb",
      "8.8 lb to your goal. One step at a time!",
      "Waist: 3.9 in to go",
    ])
  })

  it("averages Monday to Sunday and compares it with the week before", async () => {
    const { addAccount, payload, run, weigh } = setup()

    addAccount("ana")
    weigh("ana", "2026-05-24", 90)
    weigh("ana", "2026-05-25", 75)
    weigh("ana", "2026-05-31", 75)
    weigh("ana", "2026-06-01", 73)
    weigh("ana", "2026-06-07", 75)
    weigh("ana", "2026-06-08", 60)
    await run()

    expect(payload().body).toContain("Average weight 74.0 kg (−1.0 kg)")
  })

  it("goes out at 20:00 on the account's own Sunday, whatever the reminder time", async () => {
    const { addAccount, endpointsSent, run } = setup()

    addAccount("ana")
    // The first and the last zones to reach Sunday 20:00: Sunday 06:00 and Monday 07:00 in UTC.
    addAccount("bia", { timeZone: "Pacific/Kiritimati" })
    addAccount("caio", { timeZone: "Pacific/Pago_Pago" })

    // 07:00, 19:59 and 20:01 in São Paulo.
    await run("2026-06-07T10:00:00.000Z")
    await run("2026-06-07T22:59:00.000Z")
    await run("2026-06-07T23:01:00.000Z")
    expect(endpointsSent()).toEqual([])

    await run("2026-06-07T06:00:00.000Z")
    await run(SUNDAY)
    await run("2026-06-08T07:00:00.000Z")
    expect(endpointsSent()).toEqual([
      "https://fcm.googleapis.com/bia/phone",
      "https://fcm.googleapis.com/ana/phone",
      "https://fcm.googleapis.com/caio/phone",
    ])
  })

  it.each(["01", "02", "03", "04", "05", "06", "08"])(
    "sends nothing on June %s, not a Sunday",
    async (day) => {
      const { addAccount, run, send } = setup()

      addAccount("ana")
      await run(`2026-06-${day}T23:00:00.000Z`)

      expect(send).not.toHaveBeenCalled()
    },
  )

  it("sends nothing without an active goal", async () => {
    const { addAccount, run, send } = setup()

    addAccount("ana", { goal: { endDate: "2026-06-06" } })
    await run()

    expect(send).not.toHaveBeenCalled()
  })

  it("sends nothing without a record in the week", async () => {
    const { addAccount, run, send, sqlite, weigh } = setup()

    addAccount("ana")
    sqlite.exec("DELETE FROM measurements")
    weigh("ana", "2026-05-31", 74)
    weigh("ana", "2026-06-08", 74)
    await run()

    expect(send).not.toHaveBeenCalled()
  })

  it("deletes a gone subscription and keeps serving other users when one fails", async () => {
    const { addAccount, log, run, send, sqlite } = setup()

    addAccount("ana")
    addAccount("bia", { timeZone: "Mars/Olympus" })
    addAccount("caio")
    send.mockImplementation(async (device) => {
      if (device.endpoint.includes("/caio/")) {
        throw new Error("boom")
      }

      return { status: "gone" }
    })
    await run()

    expect(
      sqlite
        .prepare("SELECT user_id FROM push_subscriptions WHERE user_id = 'ana'")
        .all(),
    ).toEqual([])
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ job: "weekly-summary", userId: "caio" }),
    )
  })
})
