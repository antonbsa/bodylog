import type { Language } from "@contracts/auth"
import { translatorFor } from "@domain/messages"
import { formatMonthYear, formatWeekRange } from "@/lib/date-format"
import type { EventBars, EventMetric } from "@/lib/event-bars"
import { formatFixed } from "@/lib/number-format"
import type { TrendMetric, WeeklyAverage } from "@/lib/trend-metrics"

/** The weekly averages of a window as table content, newest week first. */
export function getWeeklyAveragesTable(
  language: Language,
  metric: TrendMetric,
  weeks: readonly WeeklyAverage[],
) {
  const t = translatorFor(language)

  return {
    heads: [
      t("trends.table.week"),
      t("trends.table.average"),
      t("trends.table.days"),
    ],
    rows: [...weeks].reverse().map((week) => ({
      cells: [
        `${formatFixed(language, week.average, metric.decimals)} ${metric.unit}`,
        String(week.count),
      ],
      key: week.weekStartDate,
      label: formatWeekRange(language, week.weekStartDate, week.weekEndDate),
    })),
  }
}

/** An event metric's bars as table content, newest first. */
export function getEventTable(
  language: Language,
  { maxLevel }: EventMetric,
  { bars, unit }: EventBars,
) {
  const t = translatorFor(language)
  const isWeekly = unit === "week"

  return {
    heads: [
      t(isWeekly ? "trends.table.week" : "trends.events.month"),
      t("trends.table.days"),
      t("trends.events.recorded"),
      ...(maxLevel === null ? [] : [t("trends.events.level")]),
    ],
    rows: [...bars].reverse().map((bar) => ({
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
    })),
  }
}
