import { throwApiError } from "../../../../infra/errors"
import type {
  Goal,
  GoalInput,
  GoalResponse,
  GoalSaveResponse,
} from "../../../../types/goals"
import { api } from "./client"

/** The active goal, or null while the user has none. */
export async function getGoal(): Promise<Goal | null> {
  const response = await api("/api/goal", { method: "GET" })

  if (!response.ok) {
    await throwApiError(response, {
      action: "Atualize a página e tente novamente.",
      message: "Não foi possível carregar a meta.",
    })
  }

  return ((await response.json()) as GoalResponse).goal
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
