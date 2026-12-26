import { useMemo, useRef, useState, type ReactNode } from "react"

import { ChoiceControl } from "@/components/choice-control"
import { LoadError } from "@/components/load-error"
import { MetricIcon } from "@/components/metric-icon"
import { PendingSyncNote } from "@/components/pending-sync-note"
import { SectionTitle } from "@/components/section-title"
import { Skeleton } from "@/components/skeleton"
import { Card } from "@/components/ui/card"
import { useElementWidth } from "@/hooks/use-element-width"
import { useGoalHistory } from "@/hooks/use-goal"
import { useLanguage } from "@/hooks/use-language"
import { useLoadedFade } from "@/hooks/use-loaded-fade"
import { useTrends } from "@/hooks/use-measurements"
import { useOutboxEntries } from "@/hooks/use-outbox"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useSessionUser } from "@/hooks/use-session-user"
import { useUnits } from "@/hooks/use-units"
import { WEEKLY_TARGET_DAYS } from "@/lib/dashboard-summary"
import { formatWeekRange } from "@/lib/date-format"
import { formatApiErrorMessage } from "@/lib/error-text"
import { EVENT_METRICS } from "@/lib/event-bars"
import {
  enabledMeasurementFields,
  filterShownMetrics,
} from "@/lib/measurement-fields"
import { formatFixed } from "@/lib/number-format"
import { hasPendingChangeIn, type MarkedTrendPoint } from "@/lib/outbox-overlay"
import {
  getMetricPoints,
  getTrendMetric,
  TREND_METRICS,
  TREND_PERIODS,
  type TrendPeriod,
  type TrendSelection,
  type TrendUnit,
} from "@/lib/trend-metrics"
import { cn } from "@/lib/utils"
import { DayRail } from "@/routes/home/components/day-rail"
import { EventTrack } from "@/routes/home/components/event-track"
import { MetricTrack } from "@/routes/home/components/metric-track"
import { trackHeightClass } from "@/routes/home/components/track-height-class"
import { WeekDays } from "@/routes/home/components/week-days"
import { useDayCursor } from "@/routes/home/hooks/use-day-cursor"
import { getTimeAxis } from "@/routes/home/lib/time-axis"
import {
  FALLBACK_CHART_WIDTH,
  type TrackMode,
} from "@/routes/home/lib/track-geometry"
import {
  getEventReadout,
  getEventRowLabel,
} from "@/routes/home/lib/week-events"
import type { WeeklyDashboard } from "@contracts/dashboard"
import type { Goal } from "@contracts/goals"

const MISSING = "—"
const NO_GOALS: Goal[] = []

/** The weekly card of wide screens: every metric's week and its chart, all on one time axis (ADR 0074). Renders nothing for an account without records. */
export function WeekTracks({
  dashboard,
  error,
  initialMetric,
  onRetry,
  today,
}: {
  dashboard: WeeklyDashboard | null
  /** The dashboard's failure, with nothing stored to show. */
  error: string | null
  /** The metric expanded at first. */
  initialMetric: TrendSelection | null
  onRetry: () => void
  today: string
}) {
  const { language } = useLanguage()
  const trends = useTrends()
  // The goal line is secondary to the data: while loading or after a failure the charts show without it.
  const goalHistory = useGoalHistory()
  const points = trends.data?.points

  function reload() {
    trends.refetch()
    goalHistory.refetch()
  }

  useRefreshOnResume(reload)

  if (points?.length === 0) {
    return null
  }

  const failure =
    dashboard === null && error !== null
      ? error
      : points === undefined && trends.isError
        ? formatApiErrorMessage(language, trends.error)
        : null

  return (
    <WeekTracksCard
      dashboard={dashboard}
      failure={failure}
      goals={goalHistory.data ?? NO_GOALS}
      initialMetric={initialMetric}
      onRetry={() => {
        onRetry()
        reload()
      }}
      points={points}
      today={today}
    />
  )
}

/** Its own component because the hooks that measure the card and listen to touches attach only when it mounts. */
function WeekTracksCard({
  dashboard,
  failure,
  goals,
  initialMetric,
  onRetry,
  points,
  today,
}: {
  dashboard: WeeklyDashboard | null
  failure: string | null
  goals: Goal[]
  initialMetric: TrendSelection | null
  onRetry: () => void
  /** Undefined until they load. */
  points: MarkedTrendPoint[] | undefined
  today: string
}) {
  const { language, t } = useLanguage()
  const units = useUnits()
  const enabled = enabledMeasurementFields(useSessionUser().data)
  const entries = useOutboxEntries()
  const [expanded, setExpanded] = useState(initialMetric)
  const [period, setPeriod] = useState<TrendPeriod>("90")
  const [unit, setUnit] = useState<TrendUnit>("%")
  const cardRef = useRef<HTMLElement | null>(null)
  const railRef = useRef<HTMLDivElement | null>(null)
  const chartWidth = useElementWidth(railRef, FALLBACK_CHART_WIDTH)

  const firstRecord = points?.[0]?.date ?? null
  const axis = useMemo(
    () => getTimeAxis(firstRecord, period, today),
    [firstRecord, period, today],
  )
  const dates = useMemo(
    () =>
      (points ?? [])
        .map(({ date }) => date)
        .filter((date) => date >= axis.windowStart && date <= axis.today),
    [axis, points],
  )
  const cursor = useDayCursor({ axis, cardRef, dates, railRef })
  const ready = dashboard && points ? { dashboard, points } : null
  const loading = ready === null && failure === null
  const loadedFade = useLoadedFade(loading)
  const metrics = filterShownMetrics(TREND_METRICS, enabled)
  const events = filterShownMetrics(EVENT_METRICS, enabled)
  // A metric hidden after it was expanded leaves no row open.
  const open = [...metrics, ...events].some(({ key }) => key === expanded)
    ? expanded
    : null
  const modeOf = (key: TrendSelection): TrackMode =>
    open === null ? "row" : open === key ? "open" : "dim"
  const toggle = (key: TrendSelection) => setExpanded(open === key ? null : key)
  const { current = null, previous = null } = dashboard ?? {}
  const hasPendingChange =
    ready !== null &&
    hasPendingChangeIn(
      entries,
      ready.dashboard.previous.weekStartDate,
      ready.dashboard.current.weekEndDate,
    )
  const hasPendingPoint = points?.some(
    ({ date, pending }) => pending && date >= axis.windowStart,
  )

  function describeDay(date: string): string {
    const point = points?.find((item) => item.date === date)

    if (!point) {
      return ""
    }

    return [
      ...metrics.map(({ key }) => {
        const metric = getTrendMetric(key, unit, units)
        const value = getMetricPoints([point], key, unit, units)[0]?.value

        return value === undefined
          ? `${metric.label(t)}: ${t("home.tracks.noValue")}`
          : `${metric.label(t)} ${formatFixed(language, value, metric.decimals)} ${metric.unit}`
      }),
      ...events.map(
        ({ key, label }) =>
          `${label(t)}: ${getEventReadout(language, point, key)}`,
      ),
    ].join("; ")
  }

  function renderRows(): ReactNode {
    if (failure !== null) {
      return (
        <LoadError
          className="min-h-week-rows content-start border-t border-border px-4 pt-3"
          message={failure}
          onRetry={onRetry}
        />
      )
    }

    return (
      <>
        <div>
          {metrics.map(({ key, label }) =>
            ready ? (
              <MetricTrack
                axis={axis}
                chartWidth={chartWidth}
                dashboard={ready.dashboard}
                date={cursor.date}
                goals={goals}
                key={key}
                metricKey={key}
                mode={modeOf(key)}
                onToggle={() => toggle(key)}
                onUnitChange={setUnit}
                period={period}
                points={ready.points}
                unit={unit}
              />
            ) : (
              <LoadingTrack
                key={key}
                label={label(t)}
                metric={key}
                mode={modeOf(key)}
              />
            ),
          )}
        </div>
        {events.length > 0 ? (
          <>
            <div className="flex items-baseline justify-between border-t border-border px-4 pt-4 pb-2">
              <h3 className="text-sm font-semibold text-muted-foreground">
                {t("home.tracks.events")}
              </h3>
              <span className="text-xs text-muted-foreground">
                {t(
                  axis.barUnit === "week"
                    ? "home.tracks.events.weekly"
                    : "home.tracks.events.monthly",
                )}
              </span>
            </div>
            <div>
              {events.map((metric) =>
                ready ? (
                  <EventTrack
                    axis={axis}
                    chartWidth={chartWidth}
                    date={cursor.date}
                    key={metric.key}
                    metric={metric}
                    mode={modeOf(metric.key)}
                    onToggle={() => toggle(metric.key)}
                    period={period}
                    points={ready.points}
                  />
                ) : (
                  <LoadingTrack
                    key={metric.key}
                    label={getEventRowLabel(language, metric)}
                    metric={metric.key}
                    mode={modeOf(metric.key)}
                  />
                ),
              )}
            </div>
          </>
        ) : null}
      </>
    )
  }

  return (
    <Card
      aria-busy={loading}
      aria-labelledby="week-title"
      asChild
      className={cn("px-0 pb-2", loadedFade)}
    >
      <section ref={cardRef} {...cursor.cardProps}>
        <div className="sticky top-0 z-10 rounded-t-xl border-b border-border bg-card pb-1">
          <div className="flex items-center justify-between gap-4 px-4 pt-3 pb-2">
            <div>
              <div className="flex items-baseline gap-2">
                <SectionTitle id="week-title" inCard>
                  {t("home.week.title")}
                </SectionTitle>
                <span
                  className="text-sm font-medium tabular-nums"
                  data-slot="week-count"
                >
                  {current?.measurementCount ?? MISSING}/{WEEKLY_TARGET_DAYS}
                </span>
              </div>
              <p
                className="flex h-6 items-center text-xs whitespace-nowrap text-muted-foreground tabular-nums"
                data-slot="week-vs"
              >
                {loading ? (
                  <Skeleton className="h-4 w-field" />
                ) : previous ? (
                  t("home.week.vs", {
                    count: previous.measurementCount,
                    range: formatWeekRange(
                      language,
                      previous.weekStartDate,
                      previous.weekEndDate,
                    ),
                    total: WEEKLY_TARGET_DAYS,
                  })
                ) : (
                  t("home.week.vsNone")
                )}
              </p>
            </div>
            <WeekDays
              className="flex gap-3"
              loading={loading}
              today={today}
              week={current}
            />
            <div className="w-periods whitespace-nowrap">
              <ChoiceControl
                label={t("trends.period")}
                onChange={setPeriod}
                options={TREND_PERIODS.map((item) => ({
                  label: t(item.labelKey),
                  value: item.value,
                }))}
                value={period}
              />
            </div>
          </div>
          <DayRail
            axis={axis}
            date={cursor.date}
            dates={dates}
            describeDay={describeDay}
            onKeyDown={cursor.onRailKeyDown}
            railRef={railRef}
            width={chartWidth}
          />
        </div>
        {renderRows()}
        {hasPendingChange || hasPendingPoint ? (
          <div className="flex flex-col gap-1 border-t border-border px-4 pt-3 pb-1 text-xs text-muted-foreground">
            {hasPendingChange ? <PendingSyncNote /> : null}
            {hasPendingPoint ? (
              <p data-slot="pending-points-note">{t("trends.pendingPoint")}</p>
            ) : null}
          </div>
        ) : null}
      </section>
    </Card>
  )
}

/** A row at its final height, with the name it will have. */
function LoadingTrack({
  label,
  metric,
  mode,
}: {
  label: string
  metric: TrendSelection
  mode: TrackMode
}) {
  return (
    <div
      className="border-t border-border first:border-t-0"
      data-slot="loading-track"
    >
      <div className={cn("flex items-center", trackHeightClass[mode])}>
        <div className="w-track-label shrink-0 pl-4">
          <span className="flex items-baseline gap-1 text-sm whitespace-nowrap text-muted-foreground">
            <MetricIcon metric={metric} />
            {label}
          </span>
          {mode === "dim" ? null : <Skeleton className="mt-1 h-4 w-1/3" />}
        </div>
        <div className="h-full flex-1 py-3 pr-4">
          <Skeleton className="h-full" />
        </div>
      </div>
    </div>
  )
}
