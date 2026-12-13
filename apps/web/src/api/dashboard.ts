import { request } from "@/api/client"
import type { WeeklyDashboard } from "@contracts/dashboard"

export function getWeeklyDashboard(): Promise<WeeklyDashboard> {
  return request<WeeklyDashboard>(
    "/api/dashboard/weekly",
    { method: "GET" },
    "LOAD_DASHBOARD_FAILED",
  )
}
