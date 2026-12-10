import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { app } from "../../apps/api/src/app"
import type { Goal, GoalListResponse } from "../../contracts/goals"
import { readBody } from "./contracts"
import { createTestEnv } from "./test-env"

const TODAY = "2026-06-10"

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
  const putGoal = (cookie: string, body: unknown) =>
    request(cookie, "/api/goal", {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
      method: "PUT",
    })
  const getGoal = async (cookie: string) =>
    (await readBody(await request(cookie, "/api/goal"), "GET /api/goal", 200))
      .goal
  const listGoals = async (cookie: string, query = "") =>
    readBody(await request(cookie, `/api/goals${query}`), "GET /api/goals", 200)
  const goalRows = (userId: string) =>
    testEnv.sqlite
      .prepare(
        "SELECT id, type, target_weight_kg, start_weight_kg, start_date, end_date FROM goals WHERE user_id = ? ORDER BY start_date, rowid",
      )
      .all(userId) as Array<Record<string, unknown>>

  return {
    ...testEnv,
    ana,
    bia,
    getGoal,
    goalRows,
    listGoals,
    putGoal,
    request,
  }
}

/** Inserts a goal version straight into the table, for history and ending tests. */
function seedGoal(
  sqlite: ReturnType<typeof createTestEnv>["sqlite"],
  userId: string,
  id: string,
  startDate: string,
  endDate: string | null,
) {
  sqlite
    .prepare(
      `INSERT INTO goals (id, user_id, type, target_weight_kg, start_weight_kg, start_date, end_date, created_at, updated_at)
       VALUES (?, ?, 'lose', 70, 80, ?, ?, 't', 't')`,
    )
    .run(id, userId, startDate, endDate)
}

function setSystemTime(iso: string) {
  vi.setSystemTime(new Date(iso))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  setSystemTime(`${TODAY}T12:00:00.000Z`)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("authentication", () => {
  it("answers 401 without a session on both routes", async () => {
    const { env } = setup()

    expect((await app.request("/api/goal", {}, env)).status).toBe(401)
    expect(
      (await app.request("/api/goal", { method: "PUT" }, env)).status,
    ).toBe(401)
    expect(
      (await app.request("/api/goal", { method: "DELETE" }, env)).status,
    ).toBe(401)
    expect((await app.request("/api/goals", {}, env)).status).toBe(401)
  })
})

describe("PUT /api/goal", () => {
  it("returns null before any goal exists", async () => {
    const { ana, getGoal } = setup()

    expect(await getGoal(ana)).toBeNull()
  })

  it("returns the start reference a goal saved today would get", async () => {
    const { ana, insertMeasurement, request } = setup()

    insertMeasurement("ana", {
      date: "2026-06-01",
      weight_kg: 90,
      waist_cm: 88,
    })
    insertMeasurement("ana", { date: "2026-06-08", weight_kg: 80 })
    insertMeasurement("ana", { date: "2026-06-10", weight_kg: 81.5 })

    const body = await readBody(
      await request(ana, "/api/goal"),
      "GET /api/goal",
      200,
    )

    expect(body.startReference).toEqual({
      weightKg: 80.75,
      bodyFatPercentage: null,
      musclePercentage: null,
      waistCm: 88,
    })
  })

  it("creates a goal with 7-day average start references", async () => {
    const { ana, getGoal, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", {
      date: "2026-06-04",
      weight_kg: 80,
      waist_cm: 90,
    })
    insertMeasurement("ana", {
      date: "2026-06-10",
      weight_kg: 81,
      body_fat_percentage: 22,
    })
    insertMeasurement("ana", { date: "2026-06-03", weight_kg: 100 })

    const response = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 72,
      weeklyRateKg: 0.5,
      targetBodyFatPercentage: 18,
      targetWaistCm: 85,
    })
    const { goal } = await readBody(response, "PUT /api/goal", 200)
    expect(goal).toMatchObject({
      type: "lose",
      targetWeightKg: 72,
      toleranceKg: null,
      deadline: null,
      weeklyRateKg: 0.5,
      targetBodyFatPercentage: 18,
      targetMusclePercentage: null,
      targetWaistCm: 85,
      startWeightKg: 80.5,
      startBodyFatPercentage: 22,
      startMusclePercentage: null,
      startWaistCm: 90,
      startDate: TODAY,
      endDate: null,
    })
    expect(await getGoal(ana)).toEqual(goal)
  })

  it("falls back to the latest record per metric when the window is empty", async () => {
    const { ana, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", {
      date: "2026-05-01",
      weight_kg: 85,
      body_fat_percentage: 25,
    })
    insertMeasurement("ana", { date: "2026-05-20", weight_kg: 84 })

    const { goal } = await readBody(
      await putGoal(ana, {
        type: "lose",
        targetWeightKg: 75,
        targetBodyFatPercentage: 20,
      }),
      "PUT /api/goal",
      200,
    )

    expect(goal).toMatchObject({
      startWeightKg: 84,
      startBodyFatPercentage: 25,
    })
  })

  it("starts a secondary metric from its first record after a past start", async () => {
    const { ana, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: "2026-05-01", weight_kg: 85 })
    insertMeasurement("ana", {
      date: "2026-05-20",
      weight_kg: 84,
      waist_cm: 92,
    })
    insertMeasurement("ana", {
      date: "2026-05-27",
      weight_kg: 83,
      waist_cm: 91,
    })

    const response = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 75,
      targetWaistCm: 85,
      startDate: "2026-05-01",
    })
    const { goal } = await readBody(response, "PUT /api/goal", 200)
    expect(goal).toMatchObject({
      startDate: "2026-05-01",
      startWeightKg: 85,
      startWaistCm: 92,
    })
  })

  it("accepts a secondary target with no record and stores no start for it", async () => {
    const { ana, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const response = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 75,
      targetMusclePercentage: 40,
    })
    const { goal } = await readBody(response, "PUT /api/goal", 200)
    expect(goal).toMatchObject({
      targetMusclePercentage: 40,
      startMusclePercentage: null,
    })
  })

  it("rejects creating a goal with no measurements", async () => {
    const { ana, goalRows, putGoal } = setup()
    const response = await putGoal(ana, { type: "lose", targetWeightKg: 72 })

    expect(await readBody(response, "PUT /api/goal", 400)).toMatchObject({
      message: "Registre uma medida antes de definir uma meta.",
      name: "ValidationError",
    })
    expect(goalRows("ana")).toEqual([])
  })

  it("surfaces the domain message for the form-level and start-level rules", async () => {
    const { ana, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const past = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 72,
      deadline: TODAY,
    })
    const wrongSide = await putGoal(ana, { type: "lose", targetWeightKg: 85 })

    expect(await readBody(past, "PUT /api/goal", 400)).toMatchObject({
      message: "O prazo precisa ser uma data futura.",
    })
    expect(await readBody(wrongSide, "PUT /api/goal", 400)).toMatchObject({
      message:
        "Para perder peso, a meta precisa ser menor que o peso atual (80 kg).",
    })
  })

  it("rejects a body that isn't a goal", async () => {
    const { ana, putGoal } = setup()
    const response = await putGoal(ana, "nope")

    expect(await readBody(response, "PUT /api/goal", 400)).toMatchObject({
      message: "Escolha Perder, Ganhar ou Manter.",
    })
  })

  it("overwrites in place a goal that started today, recomputing the start", async () => {
    const { ana, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const first = await readBody(
      await putGoal(ana, { type: "lose", targetWeightKg: 72 }),
      "PUT /api/goal",
      200,
    )

    insertMeasurement("ana", { date: "2026-06-09", weight_kg: 82 })

    const second = await readBody(
      await putGoal(ana, { type: "lose", targetWeightKg: 70 }),
      "PUT /api/goal",
      200,
    )

    expect(second.goal.id).toBe(first.goal.id)
    expect(second.goal).toMatchObject({ targetWeightKg: 70, startWeightKg: 81 })
    expect(goalRows("ana")).toHaveLength(1)
  })

  it("closes yesterday and opens a new version today when a later edit changes the goal", async () => {
    const { ana, getGoal, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const first = await readBody(
      await putGoal(ana, { type: "lose", targetWeightKg: 72 }),
      "PUT /api/goal",
      200,
    )

    setSystemTime("2026-06-12T12:00:00.000Z")
    insertMeasurement("ana", { date: "2026-06-12", weight_kg: 79 })

    const second = await readBody(
      await putGoal(ana, { type: "lose", targetWeightKg: 70 }),
      "PUT /api/goal",
      200,
    )

    expect(second.goal.id).not.toBe(first.goal.id)
    expect(second.goal).toMatchObject({
      targetWeightKg: 70,
      startWeightKg: 79.5,
      startDate: "2026-06-12",
      endDate: null,
    })
    expect(goalRows("ana")).toMatchObject([
      { id: first.goal.id, start_date: TODAY, end_date: "2026-06-11" },
      { id: second.goal.id, start_date: "2026-06-12", end_date: null },
    ])
    expect(await getGoal(ana)).toEqual(second.goal)
  })

  it("moves an active goal dated ahead of today back to today when no start is given", async () => {
    const { ana, getGoal, goalRows, insertMeasurement, putGoal, sqlite } =
      setup()

    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })
    seedGoal(sqlite, "ana", "future", "2026-06-11", null)

    const response = await putGoal(ana, { type: "lose", targetWeightKg: 72 })
    const { goal } = await readBody(response, "PUT /api/goal", 200)

    expect(goal).toMatchObject({
      id: "future",
      startDate: TODAY,
      startWeightKg: 80,
      targetWeightKg: 72,
    })
    expect(await getGoal(ana)).toEqual(goal)
    expect(goalRows("ana")).toMatchObject([
      { id: "future", start_date: TODAY, end_date: null },
    ])
  })

  it("rejects a start before the previous goal's end, so versions never overlap", async () => {
    const { ana, insertMeasurement, listGoals, putGoal, sqlite } = setup()

    // Version A ended 06-10 and B started 06-11, then today became 06-10 again
    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })
    seedGoal(sqlite, "ana", "a", "2026-06-01", "2026-06-10")
    seedGoal(sqlite, "ana", "b", "2026-06-11", null)

    const response = await putGoal(ana, { type: "lose", targetWeightKg: 72 })

    expect(await readBody(response, "PUT /api/goal", 400)).toMatchObject({
      message:
        "A meta precisa começar depois de 10/06/2026, quando a meta anterior terminou.",
    })

    const { items } = await listGoals(ana)

    expect(
      items.map((goal) => [goal.id, goal.startDate, goal.endDate]),
    ).toEqual([
      ["a", "2026-06-01", "2026-06-10"],
      ["b", "2026-06-11", null],
    ])
  })

  it("keeps the active goal when a later save changes nothing", async () => {
    const { ana, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const input = { type: "lose", targetWeightKg: 72, weeklyRateKg: 0.5 }
    const first = await readBody(
      await putGoal(ana, input),
      "PUT /api/goal",
      200,
    )

    setSystemTime("2026-06-15T12:00:00.000Z")
    insertMeasurement("ana", { date: "2026-06-15", weight_kg: 78 })

    const again = await readBody(
      await putGoal(ana, input),
      "PUT /api/goal",
      200,
    )

    expect(again.goal).toEqual(first.goal)
    expect(goalRows("ana")).toHaveLength(1)
  })

  it("keeps an unchanged goal even after the current weight passed the target", async () => {
    const { ana, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const input = { type: "lose", targetWeightKg: 72 }
    const first = await readBody(
      await putGoal(ana, input),
      "PUT /api/goal",
      200,
    )

    setSystemTime("2026-07-01T12:00:00.000Z")
    insertMeasurement("ana", { date: "2026-07-01", weight_kg: 71 })

    const again = await putGoal(ana, input)
    expect((await readBody(again, "PUT /api/goal", 200)).goal.id).toBe(
      first.goal.id,
    )
    expect(goalRows("ana")).toHaveLength(1)
  })

  it("computes yesterday in the user's time zone near midnight UTC", async () => {
    const { ana, goalRows, insertMeasurement, putGoal, sqlite } = setup()

    // 23:30 UTC on 06-10 is already 06-11 in Tokyo
    sqlite
      .prepare("UPDATE users SET time_zone = 'Asia/Tokyo' WHERE id = 'ana'")
      .run()
    setSystemTime("2026-06-10T23:30:00.000Z")
    insertMeasurement("ana", { date: "2026-06-11", weight_kg: 80 })

    const first = await readBody(
      await putGoal(ana, { type: "lose", targetWeightKg: 72 }),
      "PUT /api/goal",
      200,
    )

    setSystemTime("2026-06-11T23:30:00.000Z")
    await putGoal(ana, { type: "lose", targetWeightKg: 70 })

    expect(first.goal.startDate).toBe("2026-06-11")
    expect(goalRows("ana")).toMatchObject([
      { start_date: "2026-06-11", end_date: "2026-06-11" },
      { start_date: "2026-06-12", end_date: null },
    ])
  })
})

describe("goal start date", () => {
  it("starts the goal on a past date with the start reference of that day", async () => {
    const { ana, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: "2026-06-01", weight_kg: 84 })
    insertMeasurement("ana", { date: "2026-06-03", weight_kg: 82 })
    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const response = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 72,
      weeklyRateKg: 0.5,
      startDate: "2026-06-03",
    })
    const { goal } = await readBody(response, "PUT /api/goal", 200)
    expect(goal).toMatchObject({
      startDate: "2026-06-03",
      startWeightKg: 83,
      endDate: null,
    })
  })

  it("checks the target against the start reference of the chosen date", async () => {
    const { ana, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: "2026-06-03", weight_kg: 70 })
    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const response = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 72,
      startDate: "2026-06-03",
    })

    expect(await readBody(response, "PUT /api/goal", 400)).toMatchObject({
      message:
        "Para perder peso, a meta precisa ser menor que o peso atual (70 kg).",
    })
  })

  it("rejects a start in the future", async () => {
    const { ana, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const response = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 72,
      startDate: "2026-06-11",
    })

    expect(await readBody(response, "PUT /api/goal", 400)).toMatchObject({
      message: "A data de início não pode ser no futuro.",
    })
    expect(goalRows("ana")).toEqual([])
  })

  it("overwrites the active goal when the start moves back or stays", async () => {
    const { ana, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: "2026-06-01", weight_kg: 84 })
    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const first = await readBody(
      await putGoal(ana, {
        type: "lose",
        targetWeightKg: 72,
        startDate: "2026-06-05",
      }),
      "PUT /api/goal",
      200,
    )
    const moved = await readBody(
      await putGoal(ana, {
        type: "lose",
        targetWeightKg: 72,
        startDate: "2026-06-01",
      }),
      "PUT /api/goal",
      200,
    )

    expect(moved.goal).toMatchObject({
      id: first.goal.id,
      startDate: "2026-06-01",
      startWeightKg: 84,
    })
    expect(goalRows("ana")).toHaveLength(1)
  })

  it("closes the active goal the day before a later start and opens the new one there", async () => {
    const { ana, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: "2026-06-01", weight_kg: 84 })
    insertMeasurement("ana", { date: "2026-06-07", weight_kg: 82 })

    const first = await readBody(
      await putGoal(ana, {
        type: "lose",
        targetWeightKg: 72,
        startDate: "2026-06-01",
      }),
      "PUT /api/goal",
      200,
    )
    const second = await readBody(
      await putGoal(ana, {
        type: "lose",
        targetWeightKg: 70,
        startDate: "2026-06-07",
      }),
      "PUT /api/goal",
      200,
    )

    expect(second.goal).toMatchObject({
      startDate: "2026-06-07",
      startWeightKg: 83,
    })
    expect(goalRows("ana")).toMatchObject([
      { id: first.goal.id, start_date: "2026-06-01", end_date: "2026-06-06" },
      { id: second.goal.id, start_date: "2026-06-07", end_date: null },
    ])
  })

  it("moves the start of an unchanged goal later in place, so it can move back again", async () => {
    const { ana, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: "2026-06-01", weight_kg: 84 })
    insertMeasurement("ana", { date: "2026-06-07", weight_kg: 82 })

    const input = { type: "lose", targetWeightKg: 72 }
    const first = await readBody(
      await putGoal(ana, { ...input, startDate: "2026-06-01" }),
      "PUT /api/goal",
      200,
    )
    const later = await readBody(
      await putGoal(ana, { ...input, startDate: "2026-06-07" }),
      "PUT /api/goal",
      200,
    )

    expect(later.goal).toMatchObject({
      id: first.goal.id,
      startDate: "2026-06-07",
      startWeightKg: 83,
    })
    expect(goalRows("ana")).toHaveLength(1)

    const back = await putGoal(ana, { ...input, startDate: "2026-06-03" })

    expect(back.status).toBe(200)
    expect(goalRows("ana")).toMatchObject([
      { id: first.goal.id, start_date: "2026-06-03", end_date: null },
    ])
  })

  it("accepts the active goal's deadline once it passed, but not a new past one", async () => {
    const { ana, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: "2026-06-01", weight_kg: 84 })

    const input = { type: "lose", targetWeightKg: 72, deadline: "2026-06-20" }

    await putGoal(ana, { ...input, startDate: "2026-06-01" })
    setSystemTime("2026-06-25T12:00:00.000Z")

    const kept = await putGoal(ana, {
      ...input,
      targetBodyFatPercentage: 20,
      startDate: "2026-06-01",
    })

    expect(kept.status).toBe(200)
    expect(goalRows("ana")).toHaveLength(1)

    const changed = await putGoal(ana, { ...input, deadline: "2026-06-21" })

    expect(await readBody(changed, "PUT /api/goal", 400)).toMatchObject({
      message: "O prazo precisa ser uma data futura.",
    })
  })

  it("keeps the active goal when the targets and the start are unchanged", async () => {
    const { ana, goalRows, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: "2026-06-01", weight_kg: 84 })

    const input = { type: "lose", targetWeightKg: 72, startDate: "2026-06-01" }
    const first = await readBody(
      await putGoal(ana, input),
      "PUT /api/goal",
      200,
    )

    insertMeasurement("ana", { date: TODAY, weight_kg: 71 })

    const again = await readBody(
      await putGoal(ana, input),
      "PUT /api/goal",
      200,
    )

    expect(again.goal).toEqual(first.goal)
    expect(goalRows("ana")).toHaveLength(1)
  })

  it("rejects a start on or before the day the previous goal ended", async () => {
    const { ana, insertMeasurement, putGoal, sqlite } = setup()

    insertMeasurement("ana", { date: "2026-06-01", weight_kg: 84 })
    seedGoal(sqlite, "ana", "old", "2026-05-01", "2026-06-02")

    const early = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 72,
      startDate: "2026-06-02",
    })
    const ok = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 72,
      startDate: "2026-06-03",
    })

    expect(await readBody(early, "PUT /api/goal", 400)).toMatchObject({
      message:
        "A meta precisa começar depois de 02/06/2026, quando a meta anterior terminou.",
    })
    expect(ok.status).toBe(200)
  })

  it("rejects a start before the first weight record", async () => {
    const { ana, insertMeasurement, putGoal } = setup()

    insertMeasurement("ana", { date: "2026-06-03", weight_kg: 84 })

    const early = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 72,
      startDate: "2026-06-02",
    })
    const ok = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 72,
      startDate: "2026-06-03",
    })

    expect(await readBody(early, "PUT /api/goal", 400)).toMatchObject({
      message:
        "A meta precisa começar a partir de 03/06/2026, data do primeiro registro de peso.",
    })
    expect(ok.status).toBe(200)
  })

  it("keeps a goal editable at its own start after its first records are deleted", async () => {
    const { ana, insertMeasurement, putGoal, request, sqlite } = setup()

    insertMeasurement("ana", { date: "2026-06-01", weight_kg: 84 })
    insertMeasurement("ana", { date: "2026-06-05", weight_kg: 82 })

    const first = await readBody(
      await putGoal(ana, {
        type: "lose",
        targetWeightKg: 72,
        startDate: "2026-06-01",
      }),
      "PUT /api/goal",
      200,
    )

    sqlite.prepare("DELETE FROM measurements WHERE date = '2026-06-01'").run()

    const reference = await readBody(
      await request(ana, "/api/goal?startDate=2026-06-01"),
      "GET /api/goal",
      200,
    )
    const edited = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 70,
      startDate: "2026-06-01",
    })
    const moved = await putGoal(ana, {
      type: "lose",
      targetWeightKg: 70,
      startDate: "2026-06-02",
    })

    expect(reference.minStart).toEqual({
      date: "2026-06-05",
      reason: "first_weight",
    })
    expect(reference.startReference.weightKg).toBe(84)
    expect((await readBody(edited, "PUT /api/goal", 200)).goal).toMatchObject({
      id: first.goal.id,
      startDate: "2026-06-01",
      startWeightKg: 84,
      targetWeightKg: 70,
    })
    expect(moved.status).toBe(400)
  })

  it("saves an unchanged goal started today again, so its start picks up today's records", async () => {
    const { ana, insertMeasurement, putGoal, sqlite } = setup()
    const input = { type: "lose", targetWeightKg: 72, targetWaistCm: 78 }

    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const first = await readBody(
      await putGoal(ana, input),
      "PUT /api/goal",
      200,
    )

    sqlite
      .prepare("UPDATE measurements SET waist_cm = 84 WHERE date = ?")
      .run(TODAY)

    const again = await readBody(
      await putGoal(ana, input),
      "PUT /api/goal",
      200,
    )

    expect(first.goal.startWaistCm).toBeNull()
    expect(again.goal).toMatchObject({ id: first.goal.id, startWaistCm: 84 })
  })

  it("has no earliest start without records or ended goals", async () => {
    const { ana, request } = setup()

    const body = await readBody(
      await request(ana, "/api/goal"),
      "GET /api/goal",
      200,
    )

    expect(body.minStart).toBeNull()
  })

  it("returns the start reference of the requested date and the earliest allowed start", async () => {
    const { ana, insertMeasurement, request, sqlite } = setup()

    insertMeasurement("ana", { date: "2026-06-03", weight_kg: 82 })
    insertMeasurement("ana", { date: TODAY, weight_kg: 80 })

    const unbounded = await readBody(
      await request(ana, "/api/goal?startDate=2026-06-03"),
      "GET /api/goal",
      200,
    )

    expect(unbounded.startReference.weightKg).toBe(82)
    expect(unbounded.minStart).toEqual({
      date: "2026-06-03",
      reason: "first_weight",
    })

    seedGoal(sqlite, "ana", "old", "2026-05-01", "2026-06-02")
    seedGoal(sqlite, "ana", "older", "2026-04-01", "2026-04-30")

    const bounded = await readBody(
      await request(ana, "/api/goal"),
      "GET /api/goal",
      200,
    )

    expect(bounded.startReference.weightKg).toBe(80)
    expect(bounded.minStart).toEqual({
      date: "2026-06-03",
      reason: "previous_goal",
    })
  })

  it("rejects a malformed or future startDate query", async () => {
    const { ana, request } = setup()

    expect((await request(ana, "/api/goal?startDate=nope")).status).toBe(400)
    expect((await request(ana, "/api/goal?startDate=2026-06-11")).status).toBe(
      400,
    )
  })
})

describe("DELETE /api/goal", () => {
  it("ends the active goal yesterday, keeping it in the history", async () => {
    const { ana, getGoal, goalRows, request, sqlite } = setup()

    seedGoal(sqlite, "ana", "g1", "2026-06-01", null)

    const response = await request(ana, "/api/goal", { method: "DELETE" })

    expect(await readBody(response, "DELETE /api/goal", 200)).toEqual({
      ok: true,
    })
    expect(await getGoal(ana)).toBeNull()
    expect(goalRows("ana")).toMatchObject([
      { id: "g1", end_date: "2026-06-09" },
    ])
  })

  it("deletes a goal that started today instead of ending it before it started", async () => {
    const { ana, goalRows, request, sqlite } = setup()

    seedGoal(sqlite, "ana", "g1", TODAY, null)

    expect((await request(ana, "/api/goal", { method: "DELETE" })).status).toBe(
      200,
    )
    expect(goalRows("ana")).toEqual([])
  })

  it("answers 404 when there is no active goal", async () => {
    const { ana, request, sqlite } = setup()

    seedGoal(sqlite, "ana", "g1", "2026-05-01", "2026-05-31")

    const response = await request(ana, "/api/goal", { method: "DELETE" })

    expect(await readBody(response, "DELETE /api/goal", 404)).toMatchObject({
      message: "Você não tem uma meta ativa.",
    })
  })
})

describe("GET /api/goals", () => {
  function seedHistory(sqlite: ReturnType<typeof setup>["sqlite"]) {
    seedGoal(sqlite, "ana", "old", "2026-01-01", "2026-02-28")
    seedGoal(sqlite, "ana", "mid", "2026-03-01", "2026-04-30")
    seedGoal(sqlite, "ana", "now", "2026-05-01", null)
  }
  const ids = (body: GoalListResponse) =>
    body.items.map((goal: Goal) => goal.id)

  it("lists every goal oldest first without a range", async () => {
    const { ana, listGoals, sqlite } = setup()

    seedHistory(sqlite)

    expect(ids(await listGoals(ana))).toEqual(["old", "mid", "now"])
  })

  it("returns the goals whose validity overlaps the range, bounds inclusive", async () => {
    const { ana, listGoals, sqlite } = setup()

    seedHistory(sqlite)

    expect(ids(await listGoals(ana, "?from=2026-02-28&to=2026-03-01"))).toEqual(
      ["old", "mid"],
    )
    expect(ids(await listGoals(ana, "?from=2026-03-02&to=2026-04-29"))).toEqual(
      ["mid"],
    )
    expect(ids(await listGoals(ana, "?from=2026-05-01"))).toEqual(["now"])
    expect(ids(await listGoals(ana, "?from=2026-12-01"))).toEqual(["now"])
    expect(ids(await listGoals(ana, "?to=2026-02-28"))).toEqual(["old"])
    expect(ids(await listGoals(ana, "?to=2025-12-31"))).toEqual([])
  })

  it("rejects a malformed date and a range that ends before it starts", async () => {
    const { ana, request } = setup()
    const badDate = await request(ana, "/api/goals?from=2026-02-31")
    const reversed = await request(
      ana,
      "/api/goals?from=2026-06-02&to=2026-06-01",
    )

    expect(await readBody(badDate, "GET /api/goals", 400)).toMatchObject({
      message: "Data inválida.",
    })
    expect(await readBody(reversed, "GET /api/goals", 400)).toMatchObject({
      message: "Período inválido.",
    })
  })
})
