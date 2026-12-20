import { useLanguage } from "@/hooks/use-language"
import { Card } from "@/components/ui/card"
import { WEEKLY_TARGET_DAYS } from "@/lib/dashboard-summary"
import { formatWeekRange } from "@/lib/date-format"
import { useUnits } from "@/hooks/use-units"
import { HistoryRow } from "@/routes/history/components/history-row"
import { WeekAverages } from "@/routes/history/components/week-averages"
import { WeekTitle } from "@/routes/history/components/week-title"
import { getHistoryLayout } from "@/routes/history/lib/history-columns"
import type { HistoryView } from "@/routes/history/lib/history-view"
import type { OptionalMeasurementField } from "@contracts/auth"
import { PendingSyncNote } from "@/components/pending-sync-note"
import type { MarkedWeek } from "@/lib/outbox-overlay"

export function HistoryWeekCard({
  enabled,
  onOpenDate,
  view,
  week,
}: {
  enabled: readonly OptionalMeasurementField[]
  onOpenDate: (date: string) => void
  view: HistoryView
  week: MarkedWeek
}) {
  const { language, t } = useLanguage()
  const units = useUnits()
  const { averages, measurementCount, weekEndDate, weekStartDate } =
    week.summary
  const titleId = `history-week-${weekStartDate}`
  const layout = getHistoryLayout(view, enabled, units)

  return (
    <section aria-labelledby={titleId}>
      <WeekTitle>
        <h2 id={titleId}>
          {formatWeekRange(language, weekStartDate, weekEndDate)}
        </h2>
        <span
          aria-label={t("week.recordedDays", {
            count: measurementCount,
            total: WEEKLY_TARGET_DAYS,
          })}
          className="font-medium text-muted-foreground tabular-nums"
          data-slot="history-week-count"
        >
          {measurementCount}/{WEEKLY_TARGET_DAYS}
        </span>
      </WeekTitle>
      <Card className="px-0 py-1" data-slot="history-list">
        {week.hasPendingChange ? (
          <PendingSyncNote className="px-4 pt-2 pb-1" />
        ) : null}
        <WeekAverages averages={averages} layout={layout} />
        <div className="divide-y divide-border">
          {week.measurements.map((measurement) => (
            <HistoryRow
              key={measurement.id}
              layout={layout}
              measurement={measurement}
              onOpenDate={onOpenDate}
            />
          ))}
        </div>
      </Card>
    </section>
  )
}
