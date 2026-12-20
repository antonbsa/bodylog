import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { app } from "../../apps/api/src/app"
import { DEFAULT_MEASUREMENT_FIELDS } from "../../domain/measurement-fields"
import { readBody } from "./contracts"
import { createTestEnv } from "./test-env"

const invalidProfileBody = {
  code: "INVALID_PROFILE_INPUT",
  name: "ValidationError",
  statusCode: 400,
}

function setup() {
  const testEnv = createTestEnv()
  const ana = testEnv.signIn("ana")
  const bia = testEnv.signIn("bia")

  const request = (cookie: string, path: string, init: RequestInit = {}) =>
    app.request(
      path,
      { ...init, headers: { ...init.headers, cookie } },
      testEnv.env,
    )
  const patchMe = (cookie: string, body: unknown) =>
    request(cookie, "/api/me", {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
      method: "PATCH",
    })
  const session = async (cookie: string) =>
    (
      await readBody(
        await request(cookie, "/api/auth/session"),
        "GET /api/auth/session",
        200,
      )
    ).user

  return { ...testEnv, ana, bia, patchMe, request, session }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-06-10T12:00:00.000Z"))
})

afterEach(() => {
  vi.useRealTimers()
})

describe("profile", () => {
  it("starts with no height and no stored time zone", async () => {
    const { ana, session } = setup()

    expect(await session(ana)).toEqual({
      displayName: "ana",
      email: null,
      heightCm: null,
      id: "ana",
      measurementFields: [...DEFAULT_MEASUREMENT_FIELDS],
      language: "pt-BR",
      weightUnit: "kg",
      lengthUnit: "cm",
      waterEnabled: false,
      waterStopTime: null,
      waterTargetMl: null,
      reminderTime: null,
      timeZone: null,
    })
  })

  it("updates the height and time zone and returns the user", async () => {
    const { ana, patchMe, session } = setup()
    const response = await patchMe(ana, {
      heightCm: 172,
      timeZone: "Asia/Tokyo",
    })

    expect(await readBody(response, "PATCH /api/me", 200)).toEqual({
      user: {
        displayName: "ana",
        email: null,
        heightCm: 172,
        id: "ana",
        measurementFields: [...DEFAULT_MEASUREMENT_FIELDS],
        language: "pt-BR",
        weightUnit: "kg",
        lengthUnit: "cm",
        waterEnabled: false,
        waterStopTime: null,
        waterTargetMl: null,
        reminderTime: null,
        timeZone: "Asia/Tokyo",
      },
    })
    expect(await session(ana)).toMatchObject({
      heightCm: 172,
      timeZone: "Asia/Tokyo",
    })
  })

  it.each(["en", "pt-BR", "es"] as const)(
    "stores the %s language and returns it with the session",
    async (language) => {
      const { ana, patchMe, session } = setup()
      const response = await patchMe(ana, { language })

      expect(await readBody(response, "PATCH /api/me", 200)).toMatchObject({
        user: { language },
      })
      expect(await session(ana)).toMatchObject({ language })
    },
  )

  it("rejects an unknown language and keeps the stored one", async () => {
    const { ana, patchMe, session } = setup()

    for (const language of ["fr", "pt-br", "", null, 1]) {
      const response = await patchMe(ana, { language })

      expect(await readBody(response, "PATCH /api/me", 400)).toMatchObject(
        invalidProfileBody,
      )
    }

    expect(await session(ana)).toMatchObject({ language: "pt-BR" })
  })

  it("stores the weight and length units independently and returns them with the session", async () => {
    const { ana, patchMe, session } = setup()

    expect(await session(ana)).toMatchObject({
      lengthUnit: "cm",
      waterEnabled: false,
      waterStopTime: null,
      waterTargetMl: null,
      weightUnit: "kg",
    })

    await patchMe(ana, { weightUnit: "lb" })
    expect(await session(ana)).toMatchObject({
      lengthUnit: "cm",
      waterEnabled: false,
      waterStopTime: null,
      waterTargetMl: null,
      weightUnit: "lb",
    })

    const response = await patchMe(ana, { lengthUnit: "in" })

    expect(await readBody(response, "PATCH /api/me", 200)).toMatchObject({
      user: { language: "pt-BR", lengthUnit: "in", weightUnit: "lb" },
    })

    await patchMe(ana, { weightUnit: "kg" })
    expect(await session(ana)).toMatchObject({
      lengthUnit: "in",
      weightUnit: "kg",
    })
  })

  it("rejects an unknown unit and keeps the stored ones", async () => {
    const { ana, patchMe, session } = setup()

    for (const body of [
      { weightUnit: "st" },
      { weightUnit: "cm" },
      { weightUnit: null },
      { lengthUnit: "ft" },
      { lengthUnit: "kg" },
      { lengthUnit: 1 },
    ]) {
      const response = await patchMe(ana, body)

      expect(await readBody(response, "PATCH /api/me", 400)).toMatchObject(
        invalidProfileBody,
      )
    }

    expect(await session(ana)).toMatchObject({
      lengthUnit: "cm",
      waterEnabled: false,
      waterStopTime: null,
      waterTargetMl: null,
      weightUnit: "kg",
    })
  })

  it("updates one field without touching the other", async () => {
    const { ana, patchMe, session } = setup()

    await patchMe(ana, { heightCm: 168, timeZone: "Asia/Tokyo" })
    await patchMe(ana, { timeZone: "Europe/Lisbon" })

    expect(await session(ana)).toMatchObject({
      heightCm: 168,
      timeZone: "Europe/Lisbon",
    })
  })

  it("stores the reminder time and returns it with the session", async () => {
    const { ana, patchMe, session } = setup()
    const response = await patchMe(ana, { reminderTime: "07:30" })

    expect(await readBody(response, "PATCH /api/me", 200)).toMatchObject({
      user: { reminderTime: "07:30" },
    })
    expect(await session(ana)).toMatchObject({ reminderTime: "07:30" })
  })

  it("keeps the reminder time when another field changes and clears it with null", async () => {
    const { ana, patchMe, session } = setup()

    await patchMe(ana, { reminderTime: "07:00" })
    await patchMe(ana, { heightCm: 170 })

    expect(await session(ana)).toMatchObject({ reminderTime: "07:00" })

    await patchMe(ana, { reminderTime: null })

    expect(await session(ana)).toMatchObject({
      heightCm: 170,
      reminderTime: null,
    })
  })

  it("never changes another user's reminder time", async () => {
    const { ana, bia, patchMe, session } = setup()

    await patchMe(ana, { reminderTime: "06:15" })

    expect(await session(bia)).toMatchObject({ reminderTime: null })
  })

  it("returns the default measurement fields for an account that never chose", async () => {
    const { ana, sqlite, session } = setup()

    expect(await session(ana)).toMatchObject({
      measurementFields: DEFAULT_MEASUREMENT_FIELDS,
    })
    expect(
      sqlite
        .prepare("SELECT measurement_fields FROM users WHERE id = 'ana'")
        .get(),
    ).toEqual({ measurement_fields: null })
  })

  it("leaves the body-state fields out of the default measurement fields", async () => {
    const { ana, session } = setup()
    const { measurementFields } = (await session(ana)) as {
      measurementFields: string[]
    }

    expect(measurementFields).toEqual([
      "bodyFatPercentage",
      "musclePercentage",
      "restingMetabolismKcal",
      "waistCm",
      "sleepHours",
      "disposition",
      "notes",
    ])
  })

  it("accepts the body-state fields and stores them in canonical order", async () => {
    const { ana, patchMe, session } = setup()
    const expected = [
      "disposition",
      "energy",
      "alcohol",
      "offProtocol",
      "sick",
      "notes",
    ]
    const response = await patchMe(ana, {
      measurementFields: [
        "notes",
        "sick",
        "offProtocol",
        "alcohol",
        "energy",
        "disposition",
      ],
    })

    expect(response.status).toBe(200)
    expect(await session(ana)).toMatchObject({ measurementFields: expected })
  })

  it("stores the measurement fields in canonical order without duplicates", async () => {
    const { ana, patchMe, session } = setup()
    const response = await patchMe(ana, {
      measurementFields: ["notes", "waistCm", "notes", "bodyFatPercentage"],
    })
    const expected = ["bodyFatPercentage", "waistCm", "notes"]

    expect(await readBody(response, "PATCH /api/me", 200)).toMatchObject({
      user: { measurementFields: expected },
    })
    expect(await session(ana)).toMatchObject({ measurementFields: expected })
  })

  it("accepts an empty measurement field list and keeps the other fields", async () => {
    const { ana, patchMe, session } = setup()

    await patchMe(ana, { heightCm: 170 })

    const response = await patchMe(ana, { measurementFields: [] })

    expect(response.status).toBe(200)
    expect(await session(ana)).toMatchObject({
      heightCm: 170,
      measurementFields: [],
    })

    await patchMe(ana, { heightCm: 171 })

    expect(await session(ana)).toMatchObject({ measurementFields: [] })
  })

  it("never changes another user's measurement fields", async () => {
    const { ana, bia, patchMe, session } = setup()

    await patchMe(ana, { measurementFields: ["notes"] })

    expect(await session(bia)).toMatchObject({
      measurementFields: DEFAULT_MEASUREMENT_FIELDS,
    })
  })

  it("keeps the stored measurement fields after a rejected body", async () => {
    const { ana, patchMe, session } = setup()

    await patchMe(ana, { measurementFields: ["notes"] })

    const response = await patchMe(ana, { measurementFields: ["weightKg"] })

    expect(response.status).toBe(400)
    expect(await session(ana)).toMatchObject({ measurementFields: ["notes"] })
  })

  it("clears the height with null", async () => {
    const { ana, patchMe, session } = setup()

    await patchMe(ana, { heightCm: 168 })
    await patchMe(ana, { heightCm: null })

    expect(await session(ana)).toMatchObject({ heightCm: null })
  })

  it.each([
    ["a height below the limit", { heightCm: 49.9 }],
    ["a height above the limit", { heightCm: 250.1 }],
    ["a height that isn't a number", { heightCm: "168" }],
    ["a height with a fraction", { heightCm: 172.5 }],
    ["an unknown time zone", { timeZone: "Mars/Olympus" }],
    ["a UTC offset instead of a zone", { timeZone: "+03:00" }],
    ["a time zone that isn't a string", { timeZone: 3 }],
    ["a null time zone", { timeZone: null }],
    ["a reminder time past 23:59", { reminderTime: "24:00" }],
    ["a reminder time with invalid minutes", { reminderTime: "07:60" }],
    ["a reminder time without the leading zero", { reminderTime: "7:00" }],
    ["a reminder time with seconds", { reminderTime: "07:00:00" }],
    ["a reminder time that isn't a string", { reminderTime: 700 }],
    [
      "a measurement field list with weight",
      { measurementFields: ["weightKg"] },
    ],
    [
      "a measurement field list with an unknown key",
      { measurementFields: ["bodyFatPercentage", "bmi"] },
    ],
    ["a measurement field list with a non-string", { measurementFields: [1] }],
    [
      "a measurement field list that is not an array",
      { measurementFields: "notes" },
    ],
    ["a null measurement field list", { measurementFields: null }],
    ["a body with neither field", {}],
    ["a body that isn't an object", "168"],
    ["a body that is an array", []],
  ])("rejects %s with 400 and keeps the stored profile", async (_, body) => {
    const { ana, patchMe, session } = setup()

    await patchMe(ana, { heightCm: 168, timeZone: "America/Sao_Paulo" })

    const response = await patchMe(ana, body)

    expect(await readBody(response, "PATCH /api/me", 400)).toMatchObject(
      invalidProfileBody,
    )
    expect(await session(ana)).toMatchObject({
      heightCm: 168,
      timeZone: "America/Sao_Paulo",
    })
  })

  it.each([50, 250])("accepts a height of %s", async (heightCm) => {
    const { ana, patchMe, session } = setup()
    const response = await patchMe(ana, { heightCm })

    expect(response.status).toBe(200)
    expect(await session(ana)).toMatchObject({ heightCm })
  })

  it("ignores unknown keys in the body", async () => {
    const { ana, patchMe, session } = setup()
    const response = await patchMe(ana, { foo: 1, heightCm: 170 })

    expect(response.status).toBe(200)
    expect(await session(ana)).toEqual({
      displayName: "ana",
      email: null,
      heightCm: 170,
      id: "ana",
      measurementFields: [...DEFAULT_MEASUREMENT_FIELDS],
      language: "pt-BR",
      weightUnit: "kg",
      lengthUnit: "cm",
      waterEnabled: false,
      waterStopTime: null,
      waterTargetMl: null,
      reminderTime: null,
      timeZone: null,
    })
  })

  it("rejects a valid height when the zone in the same body is invalid", async () => {
    const { ana, patchMe, session } = setup()
    const response = await patchMe(ana, {
      heightCm: 180,
      timeZone: "Mars/Olympus",
    })

    expect(response.status).toBe(400)
    expect(await session(ana)).toMatchObject({ heightCm: null, timeZone: null })
  })

  it("stores the zone as the device spelled it, so the next start compares equal", async () => {
    const { ana, patchMe, session } = setup()

    await patchMe(ana, { timeZone: "Asia/Calcutta" })

    expect(await session(ana)).toMatchObject({ timeZone: "Asia/Calcutta" })
  })

  it("requires a session", async () => {
    const { env } = createTestEnv()
    const response = await app.request(
      "/api/me",
      { body: JSON.stringify({ heightCm: 168 }), method: "PATCH" },
      env,
    )

    expect(response.status).toBe(401)
  })

  it("never changes another user's profile", async () => {
    const { ana, bia, patchMe, session } = setup()

    await patchMe(ana, { heightCm: 168, timeZone: "Asia/Tokyo" })

    expect(await session(bia)).toMatchObject({ heightCm: null, timeZone: null })
  })
})

describe("BMI from the user's height", () => {
  function setupWithMeasurement() {
    const context = setup()

    for (const user of ["ana", "bia"]) {
      context.insertMeasurement(user, {
        body_fat_percentage: 20,
        date: "2026-06-09",
        weight_kg: 72.9,
      })
    }

    return context
  }

  it("is null everywhere while the height is unset", async () => {
    const { ana, request } = setupWithMeasurement()

    const list = await readBody(
      await request(ana, "/api/measurements"),
      "GET /api/measurements",
      200,
    )
    const lookup = await readBody(
      await request(ana, "/api/measurements/by-date/2026-06-09"),
      "GET /api/measurements/by-date/:date",
      200,
    )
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

    expect(list.items[0]?.derived).toEqual({
      bmi: null,
      bodyFatKg: 14.58,
      muscleKg: null,
    })
    expect(lookup.heightCm).toBeNull()
    expect(dashboard.current.averages.bmi).toBeNull()
    expect(dashboard.current.averages.bodyFatKg).toBe(14.58)
    expect(history.weeks[0]?.measurements[0]?.derived.bmi).toBeNull()
    expect(history.weeks[0]?.summary.averages.bmi).toBeNull()
    expect(trends.points[0]?.bmi).toBeNull()
  })

  it("follows the caller's height on every screen and never another user's", async () => {
    const { ana, bia, patchMe, request } = setupWithMeasurement()

    await patchMe(ana, { heightCm: 168 })
    await patchMe(bia, { heightCm: 180 })

    const bmiOf = async (cookie: string) => {
      const list = await readBody(
        await request(cookie, "/api/measurements"),
        "GET /api/measurements",
        200,
      )
      const lookup = await readBody(
        await request(cookie, "/api/measurements/by-date/2026-06-09"),
        "GET /api/measurements/by-date/:date",
        200,
      )
      const dashboard = await readBody(
        await request(cookie, "/api/dashboard/weekly"),
        "GET /api/dashboard/weekly",
        200,
      )
      const history = await readBody(
        await request(cookie, "/api/history/weeks"),
        "GET /api/history/weeks",
        200,
      )
      const trends = await readBody(
        await request(cookie, "/api/trends"),
        "GET /api/trends",
        200,
      )

      return {
        dashboard: dashboard.current.averages.bmi,
        history: history.weeks[0]?.measurements[0]?.derived.bmi,
        list: list.items[0]?.derived.bmi,
        lookupHeight: lookup.heightCm,
        trends: trends.points[0]?.bmi,
      }
    }

    expect(await bmiOf(ana)).toEqual({
      dashboard: 25.83,
      history: 25.83,
      list: 25.83,
      lookupHeight: 168,
      trends: 25.83,
    })
    expect(await bmiOf(bia)).toEqual({
      dashboard: 22.5,
      history: 22.5,
      list: 22.5,
      lookupHeight: 180,
      trends: 22.5,
    })
  })
})

describe("today from the user's time zone", () => {
  // Sunday 2026-06-14 22:00 in São Paulo is already Monday 2026-06-15 10:00 in Tokyo.
  beforeEach(() => {
    vi.setSystemTime(new Date("2026-06-15T01:00:00.000Z"))
  })

  it("falls back to America/Sao_Paulo while no zone is stored", async () => {
    const { ana, request } = setup()
    const dashboard = await readBody(
      await request(ana, "/api/dashboard/weekly"),
      "GET /api/dashboard/weekly",
      200,
    )

    expect(dashboard.current.weekStartDate).toBe("2026-06-08")
  })

  it("puts the current week where each user's zone says it is", async () => {
    const { ana, bia, insertMeasurement, patchMe, request } = setup()

    await patchMe(ana, { timeZone: "America/Sao_Paulo" })
    await patchMe(bia, { timeZone: "Asia/Tokyo" })

    for (const user of ["ana", "bia"]) {
      insertMeasurement(user, { date: "2026-06-14", weight_kg: 70 })
    }

    const weekOf = async (cookie: string) => {
      const dashboard = await readBody(
        await request(cookie, "/api/dashboard/weekly"),
        "GET /api/dashboard/weekly",
        200,
      )
      const history = await readBody(
        await request(cookie, "/api/history/weeks"),
        "GET /api/history/weeks",
        200,
      )

      return {
        currentWeekStart: dashboard.current.weekStartDate,
        historyWeekIsCurrent: history.weeks[0]?.summary.isCurrentWeek,
      }
    }

    expect(await weekOf(ana)).toEqual({
      currentWeekStart: "2026-06-08",
      historyWeekIsCurrent: true,
    })
    expect(await weekOf(bia)).toEqual({
      currentWeekStart: "2026-06-15",
      historyWeekIsCurrent: false,
    })
  })
})
