import { useLanguage } from "@/hooks/use-language"
import { formatWeekRange } from "@/lib/date-format"
import { formatFixed } from "@/lib/number-format"
import { CollapsibleTable } from "@/routes/trends/components/collapsible-table"
import type {
  TrendMetric,
  WeeklyAverage,
} from "@/routes/trends/lib/trend-metrics"

/** The weekly averages of the window as a collapsible table, newest week first. */
export function WeeklyAveragesTable({
  metric,
  weeks,
}: {
  metric: TrendMetric
  weeks: readonly WeeklyAverage[]
}) {
  const { language, t } = useLanguage()

  return (
    <CollapsibleTable
      heads={[
        t("trends.table.week"),
        t("trends.table.average"),
        t("trends.table.days"),
      ]}
      rows={[...weeks].reverse().map((week) => ({
        cells: [
          `${formatFixed(language, week.average, metric.decimals)} ${metric.unit}`,
          String(week.count),
        ],
        key: week.weekStartDate,
        label: formatWeekRange(language, week.weekStartDate, week.weekEndDate),
      }))}
      slot="weekly-table"
      title={t("trends.table.toggle")}
    />
  )
}
