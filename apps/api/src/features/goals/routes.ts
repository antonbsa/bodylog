import { Hono } from "hono"

import type { GoalResponse, GoalSaveResponse } from "../../../../../types/goals"
import { GoalRepository } from "../../db/repositories/goals"
import { createNotFoundError } from "../../http/request-validation"
import { getCurrentDateOnly, getUserSettings } from "../../http/user-settings"
import type { AppEnv } from "../../types"
import { addDays } from "../../../../../domain/goal"
import { listGoals } from "./list-goals"
import { saveGoal } from "./save-goal"

/** The active goal: `GET`, `PUT` and `DELETE /api/goal`. */
export const goalRoutes = new Hono<AppEnv>()

/** The goal history: `GET /api/goals`. */
export const goalHistoryRoutes = new Hono<AppEnv>()

goalRoutes.get("/", async (c) => {
  const goal = await new GoalRepository(c.env.DB, c.get("userId")).getActive()

  return c.json({ goal } satisfies GoalResponse)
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
