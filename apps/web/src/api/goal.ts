import { throwApiError } from "../../../../infra/errors"
import type {
  Goal,
  GoalInput,
  GoalListResponse,
  GoalResponse,
  GoalSaveResponse,
} from "../../../../contracts/goals"
import { api } from "./client"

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
  const response = await api("/api/goals", { method: "GET" })

  if (!response.ok) {
    await throwApiError(response, {
      action: "Atualize a página e tente novamente.",
      message: "Não foi possível carregar o histórico de metas.",
    })
  }

  return ((await response.json()) as GoalListResponse).items
}

async function fetchGoal(path: string): Promise<GoalResponse> {
  const response = await api(path, { method: "GET" })

  if (!response.ok) {
    await throwApiError(response, {
      action: "Atualize a página e tente novamente.",
      message: "Não foi possível carregar a meta.",
    })
  }

  return (await response.json()) as GoalResponse
}

export async function saveGoal(input: GoalInput): Promise<Goal> {
  const response = await api("/api/goal", {
    body: JSON.stringify(input),
    headers: { "content-type": "application/json" },
    method: "PUT",
  })

  if (!response.ok) {
    await throwApiError(response, {
      action: "Tente novamente.",
      message: "Não foi possível salvar a meta.",
    })
  }

  return ((await response.json()) as GoalSaveResponse).goal
}

export async function endGoal(): Promise<void> {
  const response = await api("/api/goal", { method: "DELETE" })

  if (!response.ok) {
    await throwApiError(response, {
      action: "Tente novamente.",
      message: "Não foi possível encerrar a meta.",
    })
  }
}
