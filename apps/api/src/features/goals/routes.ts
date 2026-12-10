import { Hono } from "hono"

import type {
  GoalListResponse,
  GoalResponse,
  GoalSaveResponse,
} from "../../../../../contracts/goals"
import type { OkResponse } from "../../../../../contracts/http"
import { GoalRepository } from "../../db/repositories/goals"
import {
  createGoalValidationError,
  createNotFoundError,
} from "../../http/request-validation"
import { getCurrentDateOnly, getUserSettings } from "../../http/user-settings"
import type { AppEnv } from "../../types"
import { addDays, isDateOnly } from "../../../../../domain/date"
import { keptStartReference } from "../../../../../domain/goal"
import { listGoals } from "./list-goals"
import { loadMinStart, loadStartReference, saveGoal } from "./save-goal"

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

  const [goal, reference, minStart] = await Promise.all([
    new GoalRepository(c.env.DB, userId).getActive(),
    loadStartReference(c.env.DB, userId, startDate),
    loadMinStart(c.env.DB, userId),
  ])
  // Matches what saving at the goal's own start uses, so the form's checks agree with the API
  const startReference =
    goal && startDate === goal.startDate
      ? keptStartReference(reference, goal)
      : reference

  return c.json({ goal, startReference, minStart } satisfies GoalResponse)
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

  return c.json({ ok: true } satisfies OkResponse)
})

goalHistoryRoutes.get("/", async (c) => {
  const body = await listGoals(c.env.DB, c.get("userId"), {
    from: c.req.query("from") ?? null,
    to: c.req.query("to") ?? null,
  })

  return c.json(body satisfies GoalListResponse)
})
