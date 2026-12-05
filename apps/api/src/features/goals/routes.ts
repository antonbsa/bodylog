import { Hono } from "hono"

import type { GoalResponse, GoalSaveResponse } from "../../../../../types/goals"
import { GoalRepository } from "../../db/repositories/goals"
import {
  createGoalValidationError,
  createNotFoundError,
} from "../../http/request-validation"
import { getCurrentDateOnly, getUserSettings } from "../../http/user-settings"
import type { AppEnv } from "../../types"
import { addDays, isDateOnly } from "../../../../../domain/date"
import { listGoals } from "./list-goals"
import { loadMinStartDate, loadStartReference, saveGoal } from "./save-goal"

/** The active goal: `GET`, `PUT` and `DELETE /api/goal`. */
export const goalRoutes = new Hono<AppEnv>()

/** The goal history: `GET /api/goals`. */
export const goalHistoryRoutes = new Hono<AppEnv>()

goalRoutes.get("/", async (c) => {
  const userId = c.get("userId")
  const { timeZone } = await getUserSettings(c)
  const today = getCurrentDateOnly(timeZone)
  const startDate = c.req.query("startDate") ?? today

  if (!isDateOnly(startDate) || startDate > today) {
    throw createGoalValidationError(
      "Informe uma data de início válida, que não seja no futuro.",
    )
  }

  const [goal, startReference, minStartDate] = await Promise.all([
    new GoalRepository(c.env.DB, userId).getActive(),
    loadStartReference(c.env.DB, userId, startDate),
    loadMinStartDate(c.env.DB, userId),
  ])

  return c.json({ goal, startReference, minStartDate } satisfies GoalResponse)
})

goalRoutes.put("/", async (c) => {
  const body: unknown = await c.req.json().catch(() => null)
  const { timeZone } = await getUserSettings(c)
  const goal = await saveGoal(
    c.env.DB,
    c.get("userId"),
    body,
    getCurrentDateOnly(timeZone),
  )

  return c.json({ goal } satisfies GoalSaveResponse)
})

goalRoutes.delete("/", async (c) => {
  const repository = new GoalRepository(c.env.DB, c.get("userId"))
  const active = await repository.getActive()

  if (!active) {
    throw createNotFoundError("GOAL_NOT_FOUND")
  }

  const { timeZone } = await getUserSettings(c)
  const today = getCurrentDateOnly(timeZone)

  // A goal that started today would end before it started, so it is removed instead
  if (active.startDate >= today) {
    await repository.delete(active.id)
  } else {
    await repository.end(active.id, addDays(today, -1))
  }

  return c.json({ ok: true })
})

goalHistoryRoutes.get("/", async (c) => {
  const body = await listGoals(c.env.DB, c.get("userId"), {
    from: c.req.query("from") ?? null,
    to: c.req.query("to") ?? null,
  })

  return c.json(body)
})
