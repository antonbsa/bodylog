import type {
  Goal,
  GoalMetric,
  GoalMetricValues,
  GoalStatusKind,
} from "../contracts/goals"
import {
  goalMetricStatus,
  sevenDayAverage,
  targetOf,
  type GoalRecord,
} from "./goal"

/** One metric's progress; `remaining` is null once nothing is left to show (reached, Manter band, no status). */
export type GoalMetricProgress = {
  metric: GoalMetric
  current: number | null
  target: number | null
  status: GoalStatusKind | null
  remaining: number | null
  expected: number | null
}

export type GoalProgress = {
  weight: GoalMetricProgress
  /** Body fat, muscle and waist in that order, only those with a target. */
  secondary: GoalMetricProgress[]
}

const SECONDARY_METRICS: readonly GoalMetric[] = ["bodyFat", "muscle", "waist"]

const AVERAGE_KEY: Record<GoalMetric, keyof GoalMetricValues> = {
  weight: "weightKg",
  bodyFat: "bodyFatPercentage",
  muscle: "musclePercentage",
  waist: "waistCm",
}

function metricProgress(
  goal: Goal | null,
  metric: GoalMetric,
  averages: GoalMetricValues,
  date: string,
): GoalMetricProgress {
  const current = averages[AVERAGE_KEY[metric]]
  const target = goal ? targetOf(goal, metric) : null
  const result =
    goal && target !== null && current !== null
      ? goalMetricStatus(goal, metric, current, date)
      : null
  const hasRemaining =
    result !== null &&
    result.status !== "reached" &&
    result.status !== "in_band" &&
    result.status !== "out_of_band"

  return {
    metric,
    current,
    target,
    status: result?.status ?? null,
    remaining: hasRemaining ? result.remaining : null,
    expected: result?.expected ?? null,
  }
}

/** Each targeted metric's 7-day average ending on `date`, its Pace status and remaining distance, and the expected value read on `date`. */
export function goalProgress(
  records: readonly GoalRecord[],
  goal: Goal | null,
  date: string,
): GoalProgress {
  const averages = sevenDayAverage(records, date)

  return {
    weight: metricProgress(goal, "weight", averages, date),
    secondary: SECONDARY_METRICS.map((metric) =>
      metricProgress(goal, metric, averages, date),
    ).filter((progress) => progress.target !== null),
  }
}
