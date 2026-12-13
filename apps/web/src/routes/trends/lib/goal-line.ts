import type { Goal } from "@contracts/goals"
import {
  effectiveDeadline,
  expectedValue,
  goalMetricOf,
  targetOf,
} from "@domain/goal"
import { METRIC_UNITS, toDisplayValue, type Units } from "@/lib/units"
import {
  hasUnitChoice,
  type MetricPoint,
  type TrendMetricKey,
  type TrendUnit,
} from "@/routes/trends/lib/trend-metrics"

/** One goal version's line over the part of the window it was in force; always at least two days. */
export type GoalLineSegment = { goalId: string; points: MetricPoint[] }

/**
 * The goal line for the charted metric between `start` and `end`, one segment per goal version in force there: the expected path to the target, then the target, or the target alone without a pace or for Manter.
 * Values are in the account's units. Empty for metrics a goal can't target, including body fat and muscle as a mass, since their targets are percentages.
 */
export function getGoalLine(
  goals: readonly Goal[],
  key: TrendMetricKey,
  unit: TrendUnit,
  start: string,
  end: string,
  units: Units = METRIC_UNITS,
): GoalLineSegment[] {
  const metric = goalMetricOf(key)

  if (!metric || (unit === "mass" && hasUnitChoice(key))) {
    return []
  }

  return goals.flatMap((goal) => {
    const target = targetOf(goal, metric)
    const from = goal.startDate > start ? goal.startDate : start
    const goalEnd = goal.endDate ?? end
    const to = goalEnd < end ? goalEnd : end

    // A single day (a goal that starts today) is a point, not a line, so it would only skew the axis and legend
    if (target === null || from >= to) {
      return []
    }

    const deadline = effectiveDeadline(goal)
    const dates =
      deadline !== null && deadline > from && deadline < to
        ? [from, deadline, to]
        : [from, to]

    return [
      {
        goalId: goal.id,
        // No expected value means no path to draw (no pace, Manter, or no start reference), so the line holds the target
        points: dates.map((date) => ({
          date,
          value: toDisplayValue(
            key,
            expectedValue(goal, metric, date) ?? target,
            units,
          ),
        })),
      },
    ]
  })
}
