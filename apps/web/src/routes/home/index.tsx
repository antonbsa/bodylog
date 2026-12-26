import { useLanguage } from "@/hooks/use-language"
import { PageTitle } from "@/components/page-title"
import { OverviewCard } from "@/routes/home/components/overview-card"
import { WaterCard } from "@/routes/home/components/water-card"
import { WeekCard } from "@/routes/home/components/week-card"
import { WeekTracks } from "@/routes/home/components/week-tracks"
import { useClearDailyReminder } from "@/routes/home/hooks/use-clear-daily-reminder"
import { useIsWideScreen } from "@/hooks/use-is-wide-screen"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useSessionUser } from "@/hooks/use-session-user"
import { useWeeklyDashboard } from "@/routes/home/hooks/use-weekly-dashboard"
import { getTodayIsoDate } from "@/lib/date-format"
import type { TrendSelection } from "@/lib/trend-metrics"
import { cn } from "@/lib/utils"

export function HomeScreen({
  initialMetric = null,
}: {
  /** The metric that starts expanded on a wide screen. */
  initialMetric?: TrendSelection | null
}) {
  const { t } = useLanguage()
  const isWide = useIsWideScreen()
  const hasWater = useSessionUser().data?.waterEnabled === true
  const { reload, state } = useWeeklyDashboard()
  const today = getTodayIsoDate()
  const week = {
    dashboard: state.dashboard,
    error: state.status === "error" ? state.message : null,
    onRetry: reload,
    today,
  }

  useRefreshOnResume(reload)
  useClearDailyReminder(today)

  // Keyed, so crossing the width limit reorders the cards without losing an open form.
  const overview = (
    <div
      className={cn("grid", isWide && hasWater && "col-span-4")}
      key="overview"
    >
      <OverviewCard today={today} />
    </div>
  )
  const water = hasWater ? (
    <div className={cn("grid", isWide && "col-span-3")} key="water">
      <WaterCard />
    </div>
  ) : null

  return (
    <>
      <PageTitle>{t("home.title")}</PageTitle>
      <div className="grid gap-3" data-width={isWide ? "full" : undefined}>
        <div className={cn("grid gap-3", isWide && hasWater && "grid-cols-7")}>
          {isWide ? [overview, water] : [water, overview]}
        </div>
        {isWide ? (
          <WeekTracks initialMetric={initialMetric} {...week} />
        ) : (
          <WeekCard {...week} />
        )}
      </div>
    </>
  )
}
