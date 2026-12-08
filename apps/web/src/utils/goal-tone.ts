import type { Goal, GoalMetric, GoalStatusKind } from "../../../../types/goals"
import { goalDirection } from "../../../../domain/goal"
import type { VariationChip, WeeklyMetric } from "./dashboard-summary"

export type GoalTone = "neutral" | "toward" | "away"

const WEEKLY_GOAL_METRIC: Partial<Record<WeeklyMetric["key"], GoalMetric>> = {
  bodyFatPercentage: "bodyFat",
  musclePercentage: "muscle",
  waistCm: "waist",
  weightKg: "weight",
}

/** The two weekly averages a chip compares; null when a week has no value. */
export type WeeklyPair = { current: number | null; previous: number | null }

/** Tone of a weekly variation chip against the goal (ADR 0054); neutral unless an active goal targets the metric and the value moved. */
export function getChipTone(
  metricKey: WeeklyMetric["key"],
  chip: VariationChip,
  { current, previous }: WeeklyPair,
  goal: Goal | null | undefined,
): GoalTone {
  const metric = WEEKLY_GOAL_METRIC[metricKey]

  if (
    !goal ||
    !metric ||
    (chip.direction !== "up" && chip.direction !== "down")
  ) {
    return "neutral"
  }

  const direction = goalDirection(goal, metric)

  if (direction) {
    return chip.direction === direction ? "toward" : "away"
  }

  // Manter weight has no direction: moving closer to the target is toward.
  if (metric !== "weight" || current === null || previous === null) {
    return "neutral"
  }

  const target = goal.targetWeightKg

  const change = Math.abs(target - current) - Math.abs(target - previous)

  return change < 0 ? "toward" : change > 0 ? "away" : "neutral"
}

const STATUS_TONE: Record<GoalStatusKind, GoalTone> = {
  ahead: "toward",
  behind: "away",
  deadline_passed: "neutral",
  distance_only: "neutral",
  in_band: "toward",
  on_pace: "toward",
  out_of_band: "away",
  reached: "toward",
}

/** Tone of a goal status on the Início overview card. */
export function getStatusTone(status: GoalStatusKind): GoalTone {
  return STATUS_TONE[status]
}
