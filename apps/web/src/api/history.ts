import { request } from "./client"
import type { HistoryWeeksPage } from "../../../../contracts/history"

export function getHistoryWeeks(before?: string): Promise<HistoryWeeksPage> {
  const query = before ? `?${new URLSearchParams({ before })}` : ""

  return request<HistoryWeeksPage>(
    `/api/history/weeks${query}`,
    { method: "GET" },
    {
      action: "Atualize a página e tente novamente.",
      message: "Não foi possível carregar o histórico.",
    },
  )
}
