import { Card } from "@/components/ui/card"
import { useLanguage } from "@/hooks/use-language"
import {
  formatMonthYear,
  formatPastDate,
  formatWeekRange,
  getTodayIsoDate,
} from "@/lib/date-format"
import type { MarkedTrendPoint } from "@/lib/outbox-overlay"
import { cn } from "@/lib/utils"
import { CollapsibleTable } from "@/routes/trends/components/collapsible-table"
import { EventChart } from "@/routes/trends/components/event-chart"
import {
  ALL_JOINTS,
  getEventBars,
  getEventMetric,
  getEventSeriesKey,
  getLastOccurrence,
} from "@/routes/trends/lib/event-bars"
import type { TrendPeriod } from "@/routes/trends/lib/trend-metrics"
import type { JointKey } from "@contracts/measurements"
import type { EventMetricKey } from "@domain/event-metrics"

/** An event metric over the period: the days it happened, their bars and the same numbers as a table (ADR 0073). */
export function EventTrend({
  joint,
  loadedFade,
  metricKey,
  period,
  points,
}: {
  joint: JointKey | typeof ALL_JOINTS
  loadedFade: string | undefined
  metricKey: EventMetricKey
  period: TrendPeriod
  points: MarkedTrendPoint[]
}) {
  const { language, t } = useLanguage()
  const today = getTodayIsoDate()
  const metric = getEventMetric(metricKey)
  const seriesKey = getEventSeriesKey(metricKey, joint)
  const lastOccurrence = getLastOccurrence(points, seriesKey, today)

  if (lastOccurrence === null) {
    return (
      <Card aria-label={t("trends.card.chart")} asChild className="py-4">
        <section>
          <p className="grid h-chart place-items-center px-3 text-center text-base text-muted-foreground">
            {t("trends.events.never")}
          </p>
        </section>
      </Card>
    )
  }

  const data = getEventBars(points, metric, seriesKey, period, today)
  const isWeekly = data.unit === "week"
  const { maxLevel } = metric

  return (
    <>
      <Card
        aria-label={t("trends.card.summary")}
        asChild
        className={cn("py-4", loadedFade)}
      >
        <section className="flex items-end justify-between gap-3">
          <div>
            <span className="mb-1 block text-xs text-muted-foreground">
              {t("trends.events.days")}
            </span>
            <span className="text-2xl font-semibold tracking-tight tabular-nums">
              {data.days}
            </span>{" "}
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {t("trends.events.ofRecorded", { count: data.recordedDays })}
            </span>
          </div>
          <div className="text-right whitespace-nowrap">
            <span className="mb-1 block text-xs text-muted-foreground">
              {t("trends.events.last")}
            </span>
            <span className="text-base font-semibold tabular-nums">
              {formatPastDate(language, lastOccurrence, today)}
            </span>
          </div>
        </section>
      </Card>

      <Card aria-label={t("trends.card.chart")} asChild className="py-4">
        <section>
          <EventChart
            data={data}
            label={
              metricKey === "jointPain" && joint !== ALL_JOINTS
                ? t("metric.jointPainOf", { joint: t(`joint.${joint}`) })
                : metric.label(t)
            }
            metric={metric}
            view={`${seriesKey}-${period}`}
          />
          {data.hasPending ? (
            <p
              className="mt-3 text-xs text-muted-foreground"
              data-slot="pending-points-note"
            >
              {t("trends.events.pending")}
            </p>
          ) : null}
        </section>
      </Card>

      <CollapsibleTable
        heads={[
          t(isWeekly ? "trends.table.week" : "trends.events.month"),
          t("trends.table.days"),
          t("trends.events.recorded"),
          ...(maxLevel === null ? [] : [t("trends.events.level")]),
        ]}
        rows={[...data.bars].reverse().map((bar) => ({
          cells: [
            String(bar.days),
            String(bar.recordedDays),
            ...(maxLevel === null
              ? []
              : [
                  bar.highestLevel === null
                    ? "—"
                    : `${bar.highestLevel}/${maxLevel}`,
                ]),
          ],
          key: bar.start,
          label: isWeekly
            ? formatWeekRange(language, bar.start, bar.end)
            : formatMonthYear(language, bar.start),
        }))}
        slot="events-table"
        title={t("trends.events.table")}
      />
    </>
  )
}
