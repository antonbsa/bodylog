import { ArrowDown } from "@phosphor-icons/react/dist/csr/ArrowDown"
import { ArrowUp } from "@phosphor-icons/react/dist/csr/ArrowUp"
import { Equals } from "@phosphor-icons/react/dist/csr/Equals"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Button } from "../../components/Button"
import { Skeleton } from "../../components/Skeleton"
import {
  WEEKLY_METRICS,
  WEEKLY_TARGET_DAYS,
  getVariationChip,
  getWeekDays,
  type VariationChip,
} from "../../utils/dashboard-summary"
import { formatWeekRange } from "../../utils/date-format"
import { formatOneDecimal } from "../../utils/number-format"
import type { WeeklyDashboard } from "../../../../../types/dashboard"

/** The neutral pill shared by the weekly and Tendências variations. */
export const chipClass =
  "inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs whitespace-nowrap text-muted-foreground"

const MISSING = "—"
const CHIP_ICON_SIZE = 14
const dayClass =
  "flex flex-col items-center gap-2 text-xs text-muted-foreground"
const dotClass = "size-4 rounded-full border-2 border-muted-foreground"

// Letters shown while loading or after a failed load, so the dots row keeps its size.
const PLACEHOLDER_DAYS = ["S", "T", "Q", "Q", "S", "S", "D"]

export function ChipIcon({
  direction,
}: {
  direction: VariationChip["direction"]
}) {
  const props = {
    "aria-hidden": true,
    size: CHIP_ICON_SIZE,
    weight: "bold",
  } as const

  if (direction === "up") {
    return <ArrowUp {...props} />
  }

  if (direction === "down") {
    return <ArrowDown {...props} />
  }

  return direction === "stable" ? <Equals {...props} /> : null
}

function WeekRows({ dashboard }: { dashboard: WeeklyDashboard | null }) {
  return (
    <>
      {WEEKLY_METRICS.map((metric) => {
        const average = dashboard?.current.averages[metric.key] ?? null
        const chip = dashboard
          ? getVariationChip(
              average,
              dashboard.previous.averages[metric.key],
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
              <span className="block text-xs text-muted-foreground">
                {metric.label}
              </span>
              <span className="block text-xl font-semibold">
                {dashboard === null ? (
                  // 24px block plus 4px margin: the 28px line of the loaded value.
                  <Skeleton className="mb-1 h-6 w-3/4" />
                ) : average === null ? (
                  <span className="tabular-nums">{MISSING}</span>
                ) : (
                  <>
                    <span className="tabular-nums">
                      {formatOneDecimal(average)}
                    </span>
                    <span className="ml-1 text-xs font-medium text-muted-foreground">
                      {metric.unit}
                    </span>
                  </>
                )}
              </span>
            </div>
            {chip ? (
              <span className={chipClass}>
                <ChipIcon direction={chip.direction} />
                {chip.text}
              </span>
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
  const days = dashboard ? getWeekDays(dashboard.current, today) : null
  const count = dashboard?.current.measurementCount
  const loading = dashboard === null && error === null

  return (
    <Card
      aria-busy={loading}
      aria-labelledby="week-title"
      asChild
      className="py-4"
    >
      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold" id="week-title">
            Esta semana
          </h2>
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
              : `${count} de ${WEEKLY_TARGET_DAYS} dias registrados`
          }
          className="mt-4 mb-2 grid grid-cols-7 text-center"
          role="img"
        >
          {days
            ? days.map((day, index) => (
                <div
                  className={dayClass}
                  data-slot="week-day"
                  data-status={day.status}
                  data-today={day.isToday ? "" : undefined}
                  key={index}
                >
                  <span className={cn(day.isToday && "font-bold text-primary")}>
                    {day.letter}
                  </span>
                  <span
                    className={cn(
                      dotClass,
                      day.status === "recorded" &&
                        "border-foreground bg-foreground",
                      day.status === "future" && "opacity-30",
                      day.isToday &&
                        "ring-2 ring-primary ring-offset-2 ring-offset-card",
                    )}
                  />
                </div>
              ))
            : PLACEHOLDER_DAYS.map((letter, index) => (
                <div className={dayClass} data-slot="week-day" key={index}>
                  <span>{letter}</span>
                  {loading ? (
                    <Skeleton className="size-4 rounded-full" />
                  ) : (
                    <span className={dotClass} />
                  )}
                </div>
              ))}
        </div>

        <p
          className="mb-1 flex h-6 items-center text-sm text-muted-foreground"
          data-slot="week-vs"
        >
          {loading ? (
            <Skeleton className="h-4 w-1/2" />
          ) : dashboard ? (
            `vs ${formatWeekRange(
              dashboard.previous.weekStartDate,
              dashboard.previous.weekEndDate,
            )} · ${dashboard.previous.measurementCount}/${WEEKLY_TARGET_DAYS}`
          ) : (
            "vs —"
          )}
        </p>

        {error !== null && dashboard === null ? (
          <div
            className="grid min-h-week-rows content-start justify-items-start gap-3 border-t border-border pt-3 text-base"
            role="alert"
          >
            <p>{error}</p>
            <Button onClick={onRetry} type="button" variant="secondary">
              Tentar de novo
            </Button>
          </div>
        ) : (
          <WeekRows dashboard={dashboard} />
        )}
      </section>
    </Card>
  )
}
