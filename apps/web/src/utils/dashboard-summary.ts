import {
  JOINT_KEYS,
  jointMetricKey,
  jointMetricLabel,
  jointOfMetricKey,
  isJointMetricKey,
  type JointMetricKey,
} from "../../../../domain/joints"
import type {
  WeeklyAverages,
  WeeklyDashboard,
  WeekSummary,
} from "../../../../contracts/dashboard"
import { shiftIsoDate } from "./date-format"
import { formatFixed } from "./number-format"

export const WEEKLY_TARGET_DAYS = 7

const DAY_LETTERS = ["S", "T", "Q", "Q", "S", "S", "D"]

export type WeeklyMetric = {
  /** Unit of the variation chip. */
  changeUnit: string
  key: Exclude<keyof WeeklyAverages, "jointPain"> | JointMetricKey
  label: string
  /** Unit shown next to the average. */
  unit: string
}

/** Rows of the weekly card, in display order. */
export const WEEKLY_METRICS: WeeklyMetric[] = [
  { changeUnit: "kg", key: "weightKg", label: "Peso", unit: "kg" },
  { changeUnit: "p.p.", key: "bodyFatPercentage", label: "Gordura", unit: "%" },
  { changeUnit: "p.p.", key: "musclePercentage", label: "Músculo", unit: "%" },
  { changeUnit: "cm", key: "waistCm", label: "Cintura", unit: "cm" },
  { changeUnit: "h", key: "sleepHours", label: "Sono", unit: "h" },
  { changeUnit: "pts", key: "disposition", label: "Disposição", unit: "/5" },
  { changeUnit: "pts", key: "energy", label: "Energia", unit: "/5" },
  { changeUnit: "pts", key: "alcohol", label: "Álcool", unit: "/3" },
]

/** A week's average for a scalar metric or a joint's row; null when the week has none. */
export function getWeeklyAverage(
  averages: WeeklyAverages | undefined,
  key: WeeklyMetric["key"],
): number | null {
  if (isJointMetricKey(key)) {
    return averages?.jointPain[jointOfMetricKey(key)] ?? null
  }

  return averages?.[key] ?? null
}

/** One row per joint with a level in either week the card compares, in catalog order. */
export function getJointWeeklyMetrics(
  dashboard: WeeklyDashboard | null,
): WeeklyMetric[] {
  if (dashboard === null) {
    return []
  }

  return JOINT_KEYS.filter(
    (joint) =>
      dashboard.current.averages.jointPain[joint] !== undefined ||
      dashboard.previous.averages.jointPain[joint] !== undefined,
  ).map((joint) => ({
    changeUnit: "pts",
    key: jointMetricKey(joint),
    label: jointMetricLabel(joint),
    unit: "/5",
  }))
}

export type VariationChip = {
  direction: "down" | "none" | "stable" | "up"
  text: string
}

function roundTo(value: number, decimals: number): number {
  return Number(value.toFixed(decimals))
}

/** Neutral chip text; "Estável" means the change rounds to zero at the displayed precision (`decimals`). */
export function getVariationChip(
  current: number | null | undefined,
  previous: number | null | undefined,
  unit: string,
  decimals = 1,
): VariationChip {
  if (current == null || previous == null) {
    return { direction: "none", text: "Sem comparação" }
  }

  const change = roundTo(
    roundTo(current, decimals) - roundTo(previous, decimals),
    decimals,
  )

  if (change === 0) {
    return { direction: "stable", text: "Estável" }
  }

  const word = change > 0 ? "Subiu" : "Caiu"

  return {
    direction: change > 0 ? "up" : "down",
    text: `${word} ${formatFixed(Math.abs(change), decimals)} ${unit}`,
  }
}

export type WeekDay = {
  date: string
  isToday: boolean
  letter: string
  status: "future" | "missing" | "recorded"
}

/** The seven days of a week (Monday to Sunday) with their dot state. */
export function getWeekDays(week: WeekSummary, today: string): WeekDay[] {
  const recorded = new Set(week.recordedDates)

  return DAY_LETTERS.map((letter, index) => {
    const date = shiftIsoDate(week.weekStartDate, index)

    return {
      date,
      isToday: date === today,
      letter,
      status: recorded.has(date)
        ? "recorded"
        : date > today
          ? "future"
          : "missing",
    }
  })
}
