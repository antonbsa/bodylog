import type { Measurement } from "../contracts/measurements"
import { getPreviousWeekRange, getWeekRange } from "./week-range"
import { WeekSummary, weeklyAverageMetricKeys } from "./week-summary"

export type Variation = {
  direction: "up" | "down" | "stable" | "none"
  change: number
}

type WeeklyMetricKey = (typeof weeklyAverageMetricKeys)[number]

/** Decimals the UI displays per metric; a change that rounds to zero there is stable. */
export const DISPLAYED_DECIMALS: Record<WeeklyMetricKey, number> = {
  weightKg: 1,
  bmi: 1,
  bodyFatPercentage: 1,
  bodyFatKg: 1,
  musclePercentage: 1,
  muscleKg: 1,
  restingMetabolismKcal: 0,
  waistCm: 1,
  sleepHours: 1,
  disposition: 1,
  energy: 1,
  alcohol: 1,
}

function roundTo(value: number, decimals: number): number {
  return Number(value.toFixed(decimals))
}

/** Compares the rounded values, so a difference below the displayed precision is stable. */
export function variationOf(
  current: number | null | undefined,
  previous: number | null | undefined,
  decimals: number,
): Variation {
  if (current == null || previous == null) {
    return { direction: "none", change: 0 }
  }

  const change = roundTo(
    roundTo(current, decimals) - roundTo(previous, decimals),
    decimals,
  )

  if (change === 0) {
    return { direction: "stable", change: 0 }
  }

  return { direction: change > 0 ? "up" : "down", change }
}

export function compareWeeks(
  measurements: Measurement[],
  options: { currentDate: string; heightCm: number | null },
): {
  current: WeekSummary
  previous: WeekSummary
  variations: Record<WeeklyMetricKey, Variation>
} {
  const currentRange = getWeekRange(options.currentDate)
  const previousRange = getPreviousWeekRange(currentRange.weekStartDate)
  const current = WeekSummary.forRange(measurements, currentRange, {
    ...options,
    isCurrentWeek: true,
  })
  const previous = WeekSummary.forRange(measurements, previousRange, {
    ...options,
    isCurrentWeek: false,
  })
  const variations = Object.fromEntries(
    weeklyAverageMetricKeys.map((key) => [
      key,
      variationOf(
        current.averages[key],
        previous.averages[key],
        DISPLAYED_DECIMALS[key],
      ),
    ]),
  ) as Record<WeeklyMetricKey, Variation>

  return { current, previous, variations }
}
