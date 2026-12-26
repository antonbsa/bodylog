import { useLanguage } from "@/hooks/use-language"
import { getWeeklyAveragesTable } from "@/lib/trend-tables"
import { CollapsibleTable } from "@/routes/trends/components/collapsible-table"
import type { TrendMetric, WeeklyAverage } from "@/lib/trend-metrics"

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
      {...getWeeklyAveragesTable(language, metric, weeks)}
      slot="weekly-table"
      title={t("trends.table.toggle")}
    />
  )
}
