import { useLanguage } from "@/hooks/use-language"
import { PageTitle } from "@/components/page-title"
import { OverviewCard } from "@/routes/home/components/overview-card"
import { WaterCard } from "@/routes/home/components/water-card"
import { WeekCard } from "@/routes/home/components/week-card"
import { useClearDailyReminder } from "@/routes/home/hooks/use-clear-daily-reminder"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useWeeklyDashboard } from "@/routes/home/hooks/use-weekly-dashboard"
import { getTodayIsoDate } from "@/lib/date-format"

export function HomeScreen() {
  const { t } = useLanguage()
  const { reload, state } = useWeeklyDashboard()
  const today = getTodayIsoDate()

  useRefreshOnResume(reload)
  useClearDailyReminder(today)

  return (
    <>
      <PageTitle>{t("home.title")}</PageTitle>
      <div className="grid gap-3">
        <WaterCard />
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
