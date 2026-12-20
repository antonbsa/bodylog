import { formatApiErrorMessage } from "@/lib/error-text"
import { useLanguage } from "@/hooks/use-language"
import { useWeeklyDashboardQuery } from "@/hooks/use-measurements"
import type { WeeklyDashboard } from "@contracts/dashboard"

export type WeeklyDashboardState = {
  dashboard: WeeklyDashboard | null
  message: string | null
  status: "error" | "loaded" | "loading"
}

export function useWeeklyDashboard(): {
  reload: () => void
  state: WeeklyDashboardState
} {
  const { language } = useLanguage()
  const query = useWeeklyDashboardQuery()

  const status = query.data ? "loaded" : query.isError ? "error" : "loading"
  const state: WeeklyDashboardState = {
    dashboard: query.data ?? null,
    message:
      status === "error" && query.error
        ? formatApiErrorMessage(language, query.error)
        : null,
    status,
  }

  return {
    reload: () => {
      query.refetch()
    },
    state,
  }
}
