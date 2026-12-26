import { Card } from "@/components/ui/card"
import { useLanguage } from "@/hooks/use-language"
import { cn } from "@/lib/utils"
import { LoadError } from "@/components/load-error"
import { MetricIcon, type MetricIconKey } from "@/components/metric-icon"
import { PendingSyncNote } from "@/components/pending-sync-note"
import { Skeleton } from "@/components/skeleton"
import { useOutboxEntries } from "@/hooks/use-outbox"
import { hasPendingChangeIn } from "@/lib/outbox-overlay"
import { useGoal } from "@/hooks/use-goal"
import { useSessionUser } from "@/hooks/use-session-user"
import { VariationBadge } from "@/components/variation-badge"
import {
  weeklyMetricsIn,
  getWeeklyEventRows,
  DAY_LETTER_KEYS,
  WEEKLY_TARGET_DAYS,
  getVariationChip,
  getWeekDays,
  type WeeklyEventRow,
} from "@/lib/dashboard-summary"
import { getChipTone } from "@/lib/goal-tone"
import { formatWeekRange } from "@/lib/date-format"
import {
  enabledMeasurementFields,
  filterShownMetrics,
} from "@/lib/measurement-fields"
import { formatOneDecimal } from "@/lib/number-format"
import { toDisplayValueOrNull } from "@/lib/units"
import { useLoadedFade } from "@/hooks/use-loaded-fade"
import { useUnits } from "@/hooks/use-units"
import { getWeekCardState } from "@/routes/home/lib/week-card-state"
import type { WeeklyDashboard } from "@contracts/dashboard"
import { JOINT_PAIN_LIMIT } from "@domain/joints"
import { SectionTitle } from "@/components/section-title"

const MISSING = "—"
const dayClass =
  "flex flex-col items-center gap-2 text-xs text-muted-foreground"
const rowClass =
  "flex h-week-row items-center justify-between gap-3 border-t border-border py-3"
const dotClass = "size-4 rounded-full border-2 border-muted-foreground"

function RowLabel({ label, metric }: { label: string; metric: MetricIconKey }) {
  return (
    <span className="flex items-baseline gap-1 text-sm text-muted-foreground">
      <MetricIcon metric={metric} />
      {label}
    </span>
  )
}

/** Days with an occurrence, against last week's in plain text: a chip would read the partial week as a drop. */
function EventRow({ loading, row }: { loading: boolean; row: WeeklyEventRow }) {
  const { t } = useLanguage()

  return (
    <div className={rowClass} data-slot="week-row">
      <div className="grow">
        <RowLabel label={row.label(t)} metric={row.key} />
        {loading ? (
          <Skeleton className="mb-1 h-6 w-full" />
        ) : (
          // Last week's count shares this line, not the label's, so a long joint name fits at 320px.
          <span className="flex items-baseline justify-between gap-3 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
            <span className="font-medium">
              <span className="text-xl font-semibold text-foreground">
                {row.days}
              </span>{" "}
              {t("home.week.days", { count: row.days })}
              {row.highestLevel === null
                ? null
                : ` · ${t("trends.events.upTo", {
                    level: row.highestLevel,
                    max: JOINT_PAIN_LIMIT.max,
                  })}`}
            </span>
            <span>{t("home.week.lastWeek", { days: row.previousDays })}</span>
          </span>
        )}
      </div>
    </div>
  )
}

function WeekRows({ dashboard }: { dashboard: WeeklyDashboard | null }) {
  const { language, t } = useLanguage()
  const units = useUnits()
  const enabled = enabledMeasurementFields(useSessionUser().data)
  const metrics = filterShownMetrics(weeklyMetricsIn(units), enabled)
  const events = filterShownMetrics(getWeeklyEventRows(dashboard), enabled)
  // A goal that is loading or failed to load leaves every chip neutral.
  const goal = useGoal().data?.goal

  return (
    <>
      {metrics.map((metric) => {
        const average = dashboard?.current.averages[metric.key] ?? null
        const previous = dashboard?.previous.averages[metric.key] ?? null
        const shown = toDisplayValueOrNull(metric.key, average, units)
        // Compared in the account's units so the chip agrees with the two values it sits between.
        const chip = dashboard
          ? getVariationChip(
              language,
              shown,
              toDisplayValueOrNull(metric.key, previous, units),
              metric.changeUnit,
            )
          : null

        return (
          <div className={rowClass} data-slot="week-row" key={metric.key}>
            <div>
              <RowLabel label={metric.label(t)} metric={metric.key} />
              <span className="block text-xl font-semibold">
                {dashboard === null ? (
                  // 24px block plus 4px margin: the 28px line of the loaded value.
                  <Skeleton className="mb-1 h-6 w-3/4" />
                ) : shown === null ? (
                  <span className="tabular-nums">{MISSING}</span>
                ) : (
                  <>
                    <span className="tabular-nums">
                      {formatOneDecimal(language, shown)}
                    </span>
                    <span className="ml-1 text-xs font-medium text-muted-foreground">
                      {metric.unit}
                    </span>
                  </>
                )}
              </span>
            </div>
            {chip ? (
              <VariationBadge
                chip={chip}
                tone={getChipTone(
                  metric.key,
                  chip,
                  {
                    current: average,
                    previous,
                  },
                  goal,
                )}
              />
            ) : dashboard === null ? (
              <Skeleton className="h-6 w-field rounded-full" />
            ) : null}
          </div>
        )
      })}
      {events.map((row) => (
        <EventRow key={row.key} loading={dashboard === null} row={row} />
      ))}
    </>
  )
}

export function WeekCard({
  dashboard,
  error,
  onRetry,
  today,
}: {
  dashboard: WeeklyDashboard | null
  error: string | null
  onRetry: () => void
  today: string
}) {
  const { language, t } = useLanguage()
  const state = getWeekCardState(dashboard, error)
  const ready = state.status === "ready" ? state.dashboard : null
  const loading = state.status === "loading"
  const loadedFade = useLoadedFade(loading)
  const entries = useOutboxEntries()
  // The averages and the comparison both come from the server, so a change in either week is missing from them.
  const hasPendingChange =
    ready !== null &&
    hasPendingChangeIn(
      entries,
      ready.previous.weekStartDate,
      ready.current.weekEndDate,
    )
  const days = ready ? getWeekDays(ready.current, today) : null
  const count = ready?.current.measurementCount

  return (
    <Card
      aria-busy={loading}
      aria-labelledby="week-title"
      asChild
      className={cn("py-4", loadedFade)}
    >
      <section>
        <div className="flex items-center justify-between">
          <SectionTitle id="week-title" inCard>
            {t("home.week.title")}
          </SectionTitle>
          {loading ? (
            <Skeleton className="h-6 w-8" />
          ) : (
            <span
              className="text-base font-medium tabular-nums"
              data-slot="week-count"
            >
              {count ?? MISSING}/{WEEKLY_TARGET_DAYS}
            </span>
          )}
        </div>

        <div
          aria-label={
            count === undefined
              ? undefined
              : t("week.recordedDays", { count, total: WEEKLY_TARGET_DAYS })
          }
          className="mt-4 mb-2 grid grid-cols-7 text-center"
          role="img"
        >
          {/* Letters stay while loading or after a failed load, so the dots row keeps its size. */}
          {DAY_LETTER_KEYS.map((letterKey, index) => {
            const day = days?.[index]

            return (
              <div
                className={dayClass}
                data-slot="week-day"
                data-status={day?.status}
                data-today={day?.isToday ? "" : undefined}
                key={letterKey}
              >
                <span
                  className={
                    day
                      ? cn(day.isToday && "font-bold text-primary")
                      : undefined
                  }
                >
                  {t(letterKey)}
                </span>
                {loading ? (
                  <Skeleton className="size-4 rounded-full" />
                ) : (
                  <span
                    className={cn(
                      dotClass,
                      day?.status === "recorded" &&
                        "border-foreground bg-foreground",
                      day?.status === "future" && "opacity-30",
                      day?.isToday &&
                        "ring-2 ring-primary ring-offset-2 ring-offset-card",
                    )}
                  />
                )}
              </div>
            )
          })}
        </div>

        <p
          className="mb-1 flex h-6 items-center text-sm text-muted-foreground"
          data-slot="week-vs"
        >
          {loading ? (
            <Skeleton className="h-4 w-1/2" />
          ) : ready ? (
            t("home.week.vs", {
              count: ready.previous.measurementCount,
              range: formatWeekRange(
                language,
                ready.previous.weekStartDate,
                ready.previous.weekEndDate,
              ),
              total: WEEKLY_TARGET_DAYS,
            })
          ) : (
            t("home.week.vsNone")
          )}
        </p>

        {hasPendingChange ? <PendingSyncNote className="mb-2" /> : null}

        {state.status === "error" ? (
          <LoadError
            className="min-h-week-rows content-start border-t border-border pt-3"
            message={state.message}
            onRetry={onRetry}
          />
        ) : (
          <WeekRows dashboard={ready} />
        )}
      </section>
    </Card>
  )
}
