import { throwApiError } from "../../../../infra/errors"
import type {
  Goal,
  GoalInput,
  GoalResponse,
  GoalSaveResponse,
} from "../../../../types/goals"
import { api } from "./client"

/** The active goal (null while the user has none) and the start reference a goal saved today would get. */
export async function getGoal(): Promise<GoalResponse> {
  const response = await api("/api/goal", { method: "GET" })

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
