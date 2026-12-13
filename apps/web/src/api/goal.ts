import type {
  Goal,
  GoalInput,
  GoalListResponse,
  GoalResponse,
  GoalSaveResponse,
} from "@contracts/goals"
import { request } from "@/api/client"

/** The active goal (null while the user has none), the start reference a goal starting today would get, and the earliest allowed start. */
export function getGoal(): Promise<GoalResponse> {
  return fetchGoal("/api/goal")
}

/** Same response, with the start reference taken on `startDate`. */
export function getGoalAtStart(startDate: string): Promise<GoalResponse> {
  return fetchGoal(`/api/goal?startDate=${startDate}`)
}

/** Every goal version the user has had, oldest start first. */
export async function getGoalHistory(): Promise<Goal[]> {
  const payload = await request<GoalListResponse>(
    "/api/goals",
    { method: "GET" },
    "LOAD_GOAL_HISTORY_FAILED",
  )

  return payload.items
}

function fetchGoal(path: string): Promise<GoalResponse> {
  return request<GoalResponse>(path, { method: "GET" }, "LOAD_GOAL_FAILED")
}

export async function saveGoal(input: GoalInput): Promise<Goal> {
  const payload = await request<GoalSaveResponse>(
    "/api/goal",
    {
      body: JSON.stringify(input),
      headers: { "content-type": "application/json" },
      method: "PUT",
    },
    "SAVE_GOAL_FAILED",
  )

  return payload.goal
}

export async function endGoal(): Promise<void> {
  await request<unknown>("/api/goal", { method: "DELETE" }, "END_GOAL_FAILED")
}
