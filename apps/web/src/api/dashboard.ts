import { request } from "./client"
import type { WeeklyDashboard } from "../../../../contracts/dashboard"

export function getWeeklyDashboard(): Promise<WeeklyDashboard> {
  return request<WeeklyDashboard>(
    "/api/dashboard/weekly",
    { method: "GET" },
    {
      action: "Atualize a página e tente novamente.",
      message: "Não foi possível carregar o resumo semanal.",
    },
  )
}
