import { Card } from "@/components/ui/card"
import { useLanguage } from "@/hooks/use-language"
import { cn } from "@/lib/utils"
import { LoadError } from "@/components/load-error"
import { MetricIcon } from "@/components/metric-icon"
import { PendingSyncNote } from "@/components/pending-sync-note"
import { Skeleton } from "@/components/skeleton"
import { useOutboxEntries } from "@/hooks/use-outbox"
import { hasPendingChangeIn } from "@/lib/outbox-overlay"
import { useGoal } from "@/hooks/use-goal"
import { useSessionUser } from "@/hooks/use-session-user"
import { VariationBadge } from "@/components/variation-badge"
import {
  weeklyMetricsIn,
  getJointWeeklyMetrics,
  getWeeklyAverage,
  DAY_LETTER_KEYS,
  WEEKLY_TARGET_DAYS,
  getVariationChip,
  getWeekDays,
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
import { SectionTitle } from "@/components/section-title"

const MISSING = "—"
const dayClass =
  "flex flex-col items-center gap-2 text-xs text-muted-foreground"
const dotClass = "size-4 rounded-full border-2 border-muted-foreground"

function WeekRows({ dashboard }: { dashboard: WeeklyDashboard | null }) {
  const { language, t } = useLanguage()
  const units = useUnits()
  const metrics = filterShownMetrics(
    [...weeklyMetricsIn(units), ...getJointWeeklyMetrics(dashboard)],
    enabledMeasurementFields(useSessionUser().data),
  )
  // A goal that is loading or failed to load leaves every chip neutral.
  const goal = useGoal().data?.goal

  return (
    <>
      {metrics.map((metric) => {
        const average = getWeeklyAverage(
          dashboard?.current.averages,
          metric.key,
        )
        const previous = getWeeklyAverage(
          dashboard?.previous.averages,
          metric.key,
        )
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
          <div
            className="flex h-week-row items-center justify-between gap-3 border-t border-border py-3"
            data-slot="week-row"
            key={metric.key}
          >
            <div>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <MetricIcon metric={metric.key} size={14} />
                {metric.label(t)}
              </span>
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
