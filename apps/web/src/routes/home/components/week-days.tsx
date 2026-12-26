import { Skeleton } from "@/components/skeleton"
import { useLanguage } from "@/hooks/use-language"
import {
  DAY_LETTER_KEYS,
  getWeekDays,
  WEEKLY_TARGET_DAYS,
} from "@/lib/dashboard-summary"
import { cn } from "@/lib/utils"
import type { WeekSummary } from "@contracts/dashboard"

const dayClass =
  "flex flex-col items-center gap-2 text-xs text-muted-foreground"
const dotClass = "size-4 rounded-full border-2 border-muted-foreground"

/** A dot per day of the week, Monday first. The letters stay while loading or after a failed load (`week` null), so the row keeps its size. */
export function WeekDays({
  className,
  loading,
  today,
  week,
}: {
  className: string
  loading: boolean
  today: string
  week: WeekSummary | null
}) {
  const { t } = useLanguage()
  const days = week ? getWeekDays(week, today) : null

  return (
    <div
      aria-label={
        week
          ? t("week.recordedDays", {
              count: week.measurementCount,
              total: WEEKLY_TARGET_DAYS,
            })
          : undefined
      }
      className={className}
      role="img"
    >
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
            <span className={cn(day?.isToday && "font-bold text-primary")}>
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
  )
}
