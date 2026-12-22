import { describe, expect, it, vi } from "vitest"

import type { WebPushResult } from "../../apps/api/src/features/push/web-push"
import { runWaterReminder } from "../../apps/api/src/features/reminders/water-reminder"
import { createTestEnv } from "./test-env"

// For 07:00–21:00, 3,000 ml and a 500 ml default the checks are 09:20, 11:40, 14:00, 16:20 and 18:40.
// São Paulo (the fallback zone) is UTC-3, so 09:20 there is 12:20 UTC, when 500 ml are expected.
const FIRST_CHECK = "2026-06-10T12:20:00.000Z"
// 11:40 in São Paulo, when 1,000 ml are expected.
const SECOND_CHECK = "2026-06-10T14:40:00.000Z"

type Account = {
  containerMl?: number
  enabled?: boolean
  language?: string
  reminderTime?: string | null
  stopTime?: string
  targetMl?: number
  timeZone?: string | null
}

function setup() {
  const testEnv = createTestEnv()
  const send = vi.fn<
    (device: { endpoint: string }, payload: string) => Promise<WebPushResult>
  >(async () => ({ status: "ok" }))
  const log = vi.fn()
  const addDevice = (userId: string, name: string, water = true) =>
    testEnv.sqlite
      .prepare(
        "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at, daily_reminder, water_reminder) VALUES (?, ?, ?, 'p', 'a', 't', 1, ?)",
      )
      .run(
        `${userId}-${name}`,
        userId,
        `https://fcm.googleapis.com/${userId}/${name}`,
        water ? 1 : 0,
      )
  /** A user with Water set up and one default container. */
  const addAccount = (userId: string, account: Account = {}) => {
    testEnv.createUser(userId, userId, {
      reminderTime: account.reminderTime ?? null,
    })
    testEnv.sqlite
      .prepare(
        "UPDATE users SET water_enabled = ?, water_target_ml = ?, water_stop_time = ?, language = ?, time_zone = ? WHERE id = ?",
      )
      .run(
        account.enabled === false ? 0 : 1,
        account.targetMl ?? 3000,
        account.stopTime ?? "21:00",
        account.language ?? "en",
        account.timeZone ?? null,
        userId,
      )
    testEnv.sqlite
      .prepare(
        "INSERT INTO water_containers (id, user_id, name, capacity_ml, is_default, created_at, updated_at) VALUES (?, ?, 'Bottle', ?, 1, 't', 't')",
      )
      .run(`${userId}-bottle`, userId, account.containerMl ?? 500)
  }
  const drink = (userId: string, amountMl: number, date = "2026-06-10") =>
    testEnv.sqlite
      .prepare(
        "INSERT INTO water_logs (id, user_id, amount_ml, logged_at, date, created_at) VALUES (?, ?, ?, 't', ?, 't')",
      )
      .run(crypto.randomUUID(), userId, amountMl, date)
  const run = (now: string) =>
    runWaterReminder(testEnv.env, new Date(now), { log, send })
  const endpointsSent = () => send.mock.calls.map(([device]) => device.endpoint)
  const bodiesSent = () =>
    send.mock.calls.map(([, payload]) => JSON.parse(payload).body as string)

  return {
    ...testEnv,
    addAccount,
    addDevice,
    bodiesSent,
    drink,
    endpointsSent,
    log,
    run,
    send,
  }
}

describe("runWaterReminder", () => {
  it("sends the shortfall to each device with the water reminder on", async () => {
    const { addAccount, addDevice, endpointsSent, run, send } = setup()

    addAccount("ana")
    addDevice("ana", "phone")
    addDevice("ana", "tablet", false)
    await run(FIRST_CHECK)

    expect(endpointsSent()).toEqual(["https://fcm.googleapis.com/ana/phone"])
    expect(JSON.parse(send.mock.calls[0]?.[1] ?? "")).toEqual({
      body: "You're 500 ml behind on water (1 container).",
      title: "BodyLog",
      type: "water",
    })
  })

  it("sends nothing on a minute that isn't a check", async () => {
    const { addAccount, addDevice, run, send } = setup()

    addAccount("ana")
    addDevice("ana", "phone")
    await run("2026-06-10T12:19:00.000Z")
    await run("2026-06-10T12:21:00.000Z")
    // 21:00 in São Paulo ends the window.
    await run("2026-06-11T00:00:00.000Z")

    expect(send).not.toHaveBeenCalled()
  })

  it("starts the window at the account's reminder time", async () => {
    const { addAccount, addDevice, run, send } = setup()

    // 08:00–21:00 puts the first check at 10:10.
    addAccount("ana", { reminderTime: "08:00" })
    addDevice("ana", "phone")
    await run(FIRST_CHECK)
    expect(send).not.toHaveBeenCalled()

    await run("2026-06-10T13:10:00.000Z")
    expect(send).toHaveBeenCalledTimes(1)
  })

  it.each([
    [750, ["You're 250 ml behind on water (0.5 containers)."]],
    [760, []],
    [1200, []],
  ])(
    "compares a %i ml total with half the default container",
    async (totalMl, bodies) => {
      const { addAccount, addDevice, bodiesSent, drink, run } = setup()

      addAccount("ana")
      addDevice("ana", "phone")
      drink("ana", totalMl)
      await run(SECOND_CHECK)

      expect(bodiesSent()).toEqual(bodies)
    },
  )

  it("counts only today's water", async () => {
    const { addAccount, addDevice, drink, run, send } = setup()

    addAccount("ana")
    addDevice("ana", "phone")
    drink("ana", 3000, "2026-06-09")
    await run(FIRST_CHECK)

    expect(send).toHaveBeenCalledTimes(1)
  })

  it("sends nothing once the target is reached", async () => {
    const { addAccount, addDevice, drink, run, send } = setup()

    addAccount("ana")
    addDevice("ana", "phone")
    drink("ana", 3000)
    await run(FIRST_CHECK)

    expect(send).not.toHaveBeenCalled()
  })

  it("sends nothing with Water off", async () => {
    const { addAccount, addDevice, run, send } = setup()

    addAccount("ana", { enabled: false })
    addDevice("ana", "phone")
    await run(FIRST_CHECK)

    expect(send).not.toHaveBeenCalled()
  })

  it.each([
    ["pt-BR", "Você está 1.500 ml atrás no consumo de água (1,5 recipientes)."],
    ["es", "Te faltan 1500 ml de agua para ir al ritmo (1,5 recipientes)."],
  ])("writes the notification in %s", async (language, body) => {
    const { addAccount, addDevice, bodiesSent, drink, run } = setup()

    addAccount("ana", { containerMl: 1000, language, targetMl: 6300 })
    drink("ana", 1500)
    addDevice("ana", "phone")
    // 6,300 ml over 840 minutes reaches 3,000 ml at 13:40, so 1,500 ml are missing.
    await run("2026-06-10T16:40:00.000Z")

    expect(bodiesSent()).toEqual([body])
  })

  it("sends nothing for a check on a time the zone skips", async () => {
    const { addAccount, addDevice, run, send } = setup()

    // 00:30–04:30 with 1,000 ml and 500 ml has one check, at 02:30, which New York skips on 2026-03-08.
    addAccount("ana", {
      reminderTime: "00:30",
      stopTime: "04:30",
      targetMl: 1000,
      timeZone: "America/New_York",
    })
    addDevice("ana", "phone")

    const from = Date.parse("2026-03-08T05:00:00.000Z")

    for (let minute = 0; minute < 240; minute += 1) {
      await run(new Date(from + minute * 60_000).toISOString())
    }

    expect(send).not.toHaveBeenCalled()

    // The day before, 02:30 exists.
    await run("2026-03-07T07:30:00.000Z")
    expect(send).toHaveBeenCalledTimes(1)
  })

  it("deletes a gone subscription and keeps serving other users when one fails", async () => {
    const { addAccount, addDevice, log, run, send, sqlite } = setup()

    addAccount("ana")
    addAccount("bia")
    addAccount("caio", { timeZone: "Mars/Olympus" })
    addDevice("ana", "phone")
    addDevice("bia", "phone")
    addDevice("caio", "phone")
    send.mockImplementation(async (device) =>
      device.endpoint.includes("/ana/") ? { status: "gone" } : { status: "ok" },
    )
    await run(FIRST_CHECK)

    expect(send).toHaveBeenCalledTimes(2)
    expect(
      sqlite
        .prepare("SELECT user_id FROM push_subscriptions ORDER BY user_id")
        .all(),
    ).toEqual([{ user_id: "bia" }, { user_id: "caio" }])
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ job: "water-reminder", userId: "caio" }),
    )
  })
})
