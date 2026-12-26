import type { EventMetricKey } from "@domain/event-metrics"
import { JOINT_KEYS, jointMetricKey, type JointMetricKey } from "@domain/joints"
import { addDays } from "@domain/date"
import { variationOf } from "@domain/week-comparison"
import type { Language } from "@contracts/auth"
import type {
  WeeklyAverages,
  WeeklyDashboard,
  WeekSummary,
} from "@contracts/dashboard"
import {
  translatorFor,
  type MessageKey,
  type Translate,
} from "@domain/messages"
import {
  METRIC_CATALOG,
  type CatalogMetricKey,
  withAccountUnits,
} from "@/lib/metric-catalog"
import type { Units } from "@/lib/units"
import { formatFixed } from "@/lib/number-format"

export const WEEKLY_TARGET_DAYS = 7

/** Message key of each weekday's letter, Monday first. */
export const DAY_LETTER_KEYS = [
  "week.day.mon",
  "week.day.tue",
  "week.day.wed",
  "week.day.thu",
  "week.day.fri",
  "week.day.sat",
  "week.day.sun",
] as const satisfies readonly MessageKey[]

export type WeeklyMetric = {
  /** Unit of the variation chip. */
  changeUnit: string
  key: keyof WeeklyAverages & CatalogMetricKey
  label: (t: Translate) => string
  /** Unit shown next to the average. */
  unit: string
}

/** Rows of the weekly card that show an average, in display order. */
export const WEEKLY_METRICS: WeeklyMetric[] = (
  [
    "weightKg",
    "bodyFatPercentage",
    "musclePercentage",
    "waistCm",
    "sleepHours",
    "disposition",
    "energy",
  ] as const
).map((key) => {
  const { changeUnit, label, unit } = METRIC_CATALOG[key]

  return { changeUnit, key, label, unit }
})

/** The weekly rows with the weight and waist units of the account. */
export function weeklyMetricsIn(units: Units): WeeklyMetric[] {
  return WEEKLY_METRICS.map((metric) =>
    withAccountUnits(metric.key, metric, units),
  )
}

/** A weekly row that counts days instead of averaging (ADR 0073). */
export type WeeklyEventRow = {
  days: number
  /** The week's highest pain in a joint; null for the other metrics, and for a joint without pain in the week. */
  highestLevel: number | null
  key: Exclude<EventMetricKey, "jointPain"> | JointMetricKey
  label: (t: Translate) => string
  previousDays: number
}

/** The event rows of the weekly card, in display order: alcohol always, a joint or a flag only when it occurred in either week. While loading, that leaves alcohol, at 0. */
export function getWeeklyEventRows(
  dashboard: WeeklyDashboard | null,
): WeeklyEventRow[] {
  const current = dashboard?.current.eventDays
  const previous = dashboard?.previous.eventDays
  const scalarRow = (
    key: Exclude<EventMetricKey, "jointPain">,
  ): WeeklyEventRow => ({
    days: current?.[key] ?? 0,
    highestLevel: null,
    key,
    label: (t) => t(`settings.fields.field.${key}`),
    previousDays: previous?.[key] ?? 0,
  })
  const jointRows = JOINT_KEYS.map((joint): WeeklyEventRow => {
    const pain = current?.jointPain[joint]

    return {
      days: pain?.days ?? 0,
      highestLevel: pain?.highestLevel ?? null,
      key: jointMetricKey(joint),
      label: (t) => t("metric.jointPainOf", { joint: t(`joint.${joint}`) }),
      previousDays: previous?.jointPain[joint]?.days ?? 0,
    }
  })

  return [
    scalarRow("alcohol"),
    ...[...jointRows, scalarRow("offProtocol"), scalarRow("sick")].filter(
      (row) => row.days > 0 || row.previousDays > 0,
    ),
  ]
}

export type VariationChip = {
  direction: "down" | "none" | "stable" | "up"
  text: string
}

/** Neutral chip text phrasing the domain Variation at the displayed precision (`decimals`). */
export function getVariationChip(
  language: Language,
  current: number | null | undefined,
  previous: number | null | undefined,
  unit: string,
  decimals = 1,
): VariationChip {
  const { direction, change } = variationOf(current, previous, decimals)

  const t = translatorFor(language)

  if (direction === "none") {
    return { direction, text: t("variation.none") }
  }

  if (direction === "stable") {
    return { direction, text: t("variation.stable") }
  }

  return {
    direction,
    text: t(direction === "up" ? "variation.up" : "variation.down", {
      change: formatFixed(language, Math.abs(change), decimals),
      unit,
    }),
  }
}

export type WeekDay = {
  date: string
  isToday: boolean
  letterKey: (typeof DAY_LETTER_KEYS)[number]
  status: "future" | "missing" | "recorded"
}

/** The seven days of a week (Monday to Sunday) with their dot state. */
export function getWeekDays(week: WeekSummary, today: string): WeekDay[] {
  const recorded = new Set(week.recordedDates)

  return DAY_LETTER_KEYS.map((letterKey, index) => {
    const date = addDays(week.weekStartDate, index)

    return {
      date,
      isToday: date === today,
      letterKey,
      status: recorded.has(date)
        ? "recorded"
        : date > today
          ? "future"
          : "missing",
    }
  })
}
