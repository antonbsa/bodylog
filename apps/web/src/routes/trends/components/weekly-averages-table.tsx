import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"

import { Card } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { useLanguage } from "@/hooks/use-language"
import { formatWeekRange } from "@/lib/date-format"
import { formatFixed } from "@/lib/number-format"
import { cn } from "@/lib/utils"
import type {
  TrendMetric,
  WeeklyAverage,
} from "@/routes/trends/lib/trend-metrics"

const cellClass = "border-t border-border px-1 py-2 text-right first:text-left"
const headClass = "font-medium text-muted-foreground"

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
    <Card data-slot="weekly-table">
      <Collapsible>
        <CollapsibleTrigger className="group flex min-h-tap w-full items-center justify-between px-1 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {t("trends.table.toggle")}
          <CaretDown
            aria-hidden="true"
            className="transition-transform group-data-open:rotate-180 motion-reduce:transition-none"
            size={16}
            weight="bold"
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={cn(cellClass, headClass)} scope="col">
                  {t("trends.table.week")}
                </th>
                <th className={cn(cellClass, headClass)} scope="col">
                  {t("trends.table.average")}
                </th>
                <th className={cn(cellClass, headClass)} scope="col">
                  {t("trends.table.days")}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...weeks].reverse().map((week) => (
                <tr key={week.weekStartDate}>
                  <th className={cn(cellClass, "font-normal")} scope="row">
                    {formatWeekRange(
                      language,
                      week.weekStartDate,
                      week.weekEndDate,
                    )}
                  </th>
                  <td className={cn(cellClass, "tabular-nums")}>
                    {formatFixed(language, week.average, metric.decimals)}{" "}
                    {metric.unit}
                  </td>
                  <td className={cn(cellClass, "tabular-nums")}>
                    {week.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
