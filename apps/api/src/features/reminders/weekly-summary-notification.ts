import type { GoalMetric, GoalStatusKind } from "../../../../../contracts/goals"
import type {
  GoalMetricProgress,
  GoalProgress,
} from "../../../../../domain/goal-progress"
import type { Language } from "../../../../../domain/language"
import { type MessageKey, translatorFor } from "../../../../../domain/messages"
import {
  lengthFromCm,
  type LengthUnit,
  weightFromKg,
  type WeightUnit,
} from "../../../../../domain/units"
import {
  DISPLAYED_DECIMALS,
  variationOf,
} from "../../../../../domain/week-comparison"
import type { WeekRange } from "../../../../../domain/week-range"

type Units = { length: LengthUnit; weight: WeightUnit }

/** The statuses a secondary target names; the others show the distance left, since an unfavorable one is never named (ADR 0072). */
const NAMED_SECONDARY_STATUSES: Partial<Record<GoalStatusKind, MessageKey>> = {
  reached: "notification.weekly.secondary.reached",
  ahead: "notification.weekly.secondary.ahead",
  on_pace: "notification.weekly.secondary.on_pace",
  in_band: "notification.weekly.secondary.in_band",
}

/** The push payload of the weekly summary; `type` tells the service worker apart from the reminders. */
export function weeklySummaryPayload({
  language,
  previousWeightKg,
  progress,
  units,
  week,
}: {
  language: Language
  /** The average of the week before; null without a record in it. */
  previousWeightKg: number | null
  progress: GoalProgress
  units: Units
  week: WeekRange
}): string {
  const t = translatorFor(language)
  const { weight } = progress
  const decimals = DISPLAYED_DECIMALS.weightKg
  const format = new Intl.NumberFormat(language, {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  })
  const amount = (value: number, metric: GoalMetric) =>
    metric === "weight"
      ? `${format.format(weightFromKg(value, units.weight))} ${units.weight}`
      : metric === "waist"
        ? `${format.format(lengthFromCm(value, units.length))} ${units.length}`
        : `${format.format(value)} p.p.`

  function variationText(): string | null {
    const { change, direction } = variationOf(
      weight.current === null
        ? null
        : weightFromKg(weight.current, units.weight),
      previousWeightKg === null
        ? null
        : weightFromKg(previousWeightKg, units.weight),
      decimals,
    )

    if (direction === "none") {
      return null
    }

    return direction === "stable"
      ? t("notification.weekly.stable")
      : `${change > 0 ? "+" : "−"}${format.format(Math.abs(change))} ${units.weight}`
  }

  function secondaryText(row: GoalMetricProgress): string[] {
    if (row.metric === "weight" || row.status === null) {
      return []
    }

    const namedKey = NAMED_SECONDARY_STATUSES[row.status]
    const status = namedKey
      ? t(namedKey)
      : t("notification.weekly.secondary.left", {
          left: amount(row.remaining ?? 0, row.metric),
        })

    return [`${t(`notification.weekly.metric.${row.metric}`)}: ${status}`]
  }

  const average = amount(weight.current ?? 0, "weight")
  const variation = variationText()
  const lines = [
    variation === null
      ? t("notification.weekly.weight", { average })
      : t("notification.weekly.weightWithVariation", { average, variation }),
    weight.status === null
      ? ""
      : t(`notification.weekly.goal.${weight.status}`, {
          left: amount(weight.remaining ?? 0, "weight"),
        }),
    progress.secondary.flatMap(secondaryText).join(" · "),
  ]

  return JSON.stringify({
    body: lines.filter((line) => line !== "").join("\n"),
    title: t("notification.weekly.title", { week: weekText(language, week) }),
    type: "weekly",
  })
}

/** The week as a short date range, such as "Nov 23 – 29". */
function weekText(
  language: Language,
  { weekEndDate, weekStartDate }: WeekRange,
): string {
  const utcDay = (date: string) => new Date(`${date}T00:00:00.000Z`)

  return new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).formatRange(utcDay(weekStartDate), utcDay(weekEndDate))
}
