import { PageTitle } from "@/components/page-title"
import { OverviewCard } from "@/routes/home/overview-card"
import { WeekCard } from "@/routes/home/week-card"
import { useClearDailyReminder } from "@/routes/home/use-clear-daily-reminder"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useWeeklyDashboard } from "@/routes/home/use-weekly-dashboard"
import { getTodayIsoDate } from "@/lib/date-format"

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
