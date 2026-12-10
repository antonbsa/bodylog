import { PageTitle } from "@/screens/components/PageTitle"
import { OverviewCard } from "@/screens/components/OverviewCard"
import { WeekCard } from "@/screens/components/WeekCard"
import { useClearDailyReminder } from "@/hooks/useClearDailyReminder"
import { useRefreshOnResume } from "@/hooks/useRefreshOnResume"
import { useWeeklyDashboard } from "@/hooks/useWeeklyDashboard"
import { getTodayIsoDate } from "@/utils/date-format"

export function HomeScreen() {
  const { reload, state } = useWeeklyDashboard()
  const today = getTodayIsoDate()

  useRefreshOnResume(reload)
  useClearDailyReminder(today)

  return (
    <>
      <PageTitle>Início</PageTitle>
      <div className="grid gap-3">
        <OverviewCard today={today} />
        <WeekCard
          dashboard={state.dashboard}
          error={state.status === "error" ? state.message : null}
          onRetry={reload}
          today={today}
        />
      </div>
    </>
  )
}
