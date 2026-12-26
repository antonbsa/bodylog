import type { Language } from "@contracts/auth"
import { translatorFor } from "@domain/messages"
import { variationOf } from "@domain/week-comparison"
import { formatPastDate } from "@/lib/date-format"
import { formatFixed } from "@/lib/number-format"
import type {
  TrendMetric,
  TrendPeriod,
  WeeklyAverage,
} from "@/lib/trend-metrics"

/** The last weekly average against the first, as plain text: the comparison Trends shows in its chip. */
export function getPeriodChange(
  language: Language,
  weeks: readonly WeeklyAverage[],
  { changeUnit, decimals }: TrendMetric,
): string {
  const t = translatorFor(language)
  const { change, direction } =
    weeks.length < 2
      ? variationOf(null, null, decimals)
      : variationOf(weeks.at(-1)?.average, weeks[0].average, decimals)

  if (direction === "none") {
    return t("variation.none")
  }

  if (direction === "stable") {
    return t("home.tracks.noChange")
  }

  return t(change < 0 ? "home.tracks.less" : "home.tracks.more", {
    change: formatFixed(language, Math.abs(change), decimals),
    unit: changeUnit,
  })
}

/** What the numbers of the period cover: "In 90 days", or since the first record of a shorter history. */
export function getPeriodName(
  language: Language,
  period: TrendPeriod,
  { clipped, start }: { clipped: boolean; start: string },
  today: string,
): string {
  const t = translatorFor(language)

  return clipped
    ? t("home.tracks.period.since", {
        date: formatPastDate(language, start, today),
      })
    : t(`home.tracks.period.${period}`)
}
