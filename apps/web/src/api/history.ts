import { request } from "@/api/client"
import type { HistoryWeeksPage } from "@contracts/history"

export function getHistoryWeeks(before?: string): Promise<HistoryWeeksPage> {
  const query = before ? `?${new URLSearchParams({ before })}` : ""

  return request<HistoryWeeksPage>(
    `/api/history/weeks${query}`,
    { method: "GET" },
    "LOAD_HISTORY_FAILED",
  )
}
