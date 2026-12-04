import {
  goalMetricStatus,
  sevenDayAverage,
  type GoalRecord,
} from "../../../../domain/goal"
import type {
  Goal,
  GoalMetric,
  GoalMetricValues,
  GoalStatusKind,
} from "../../../../types/goals"
import { getStatusTone, type GoalTone } from "./goal-tone"
import { formatOneDecimal } from "./number-format"

export const OVERVIEW_MISSING = "—"

export type OverviewRow = {
  /** Formatted 7-day average, or the dash when the window has no value. */
  average: string
  label: string
  metric: GoalMetric
  /** "Faltam X unit"; null once reached, after the deadline (the status says it) and for Manter bands. */
  remaining: string | null
  status: { label: string; tone: GoalTone } | null
  /** Formatted target with its unit, null without a goal target. */
  target: string | null
  unit: string
}

export type Overview = {
  emptyAccount: boolean
  secondary: OverviewRow[]
  weight: OverviewRow
}

const METRICS: Array<{
  average: keyof GoalMetricValues
  distanceUnit: string
  label: string
  metric: GoalMetric
  target: (goal: Goal) => number | null
  unit: string
}> = [
  {
    average: "weightKg",
    distanceUnit: "kg",
    label: "Peso",
    metric: "weight",
    target: (goal) => goal.targetWeightKg,
    unit: "kg",
  },
  {
    average: "bodyFatPercentage",
    distanceUnit: "p.p.",
    label: "Gordura",
    metric: "bodyFat",
    target: (goal) => goal.targetBodyFatPercentage,
    unit: "%",
  },
  {
    average: "musclePercentage",
    distanceUnit: "p.p.",
    label: "Músculo",
    metric: "muscle",
    target: (goal) => goal.targetMusclePercentage,
    unit: "%",
  },
  {
    average: "waistCm",
    distanceUnit: "cm",
    label: "Cintura",
    metric: "waist",
    target: (goal) => goal.targetWaistCm,
    unit: "cm",
  },
]

const STATUS_LABEL: Partial<Record<GoalStatusKind, string>> = {
  ahead: "Adiantado",
  behind: "Atrasado",
  in_band: "Na faixa",
  on_pace: "No ritmo",
  out_of_band: "Fora da faixa",
  reached: "Meta atingida",
}

function buildRow(
  config: (typeof METRICS)[number],
  averages: GoalMetricValues,
  goal: Goal | null,
  today: string,
): OverviewRow {
  const current = averages[config.average]
  const target = goal ? config.target(goal) : null
  const row: OverviewRow = {
    average: current === null ? OVERVIEW_MISSING : formatOneDecimal(current),
    label: config.label,
    metric: config.metric,
    remaining: null,
    status: null,
    target:
      target === null ? null : `${formatOneDecimal(target)} ${config.unit}`,
    unit: config.unit,
  }

  const result =
    goal && current !== null
      ? goalMetricStatus(goal, config.metric, current, today)
      : null

  if (!result) {
    return row
  }

  const amount = `${formatOneDecimal(result.remaining)} ${config.distanceUnit}`
  const tone = getStatusTone(result.status)

  switch (result.status) {
    case "deadline_passed":
      return {
        ...row,
        status: { label: `Prazo encerrado · faltam ${amount}`, tone },
      }
    case "distance_only":
      return { ...row, remaining: `Faltam ${amount}` }
    case "in_band":
    case "out_of_band":
    case "reached":
      return { ...row, status: { label: STATUS_LABEL[result.status]!, tone } }
    default:
      return {
        ...row,
        remaining: `Faltam ${amount}`,
        status: { label: STATUS_LABEL[result.status]!, tone },
      }
  }
}

/** View model of the Início overview card: the 7-day averages with, for an active goal, each targeted metric's target, remaining distance and status. */
export function buildOverview(
  records: readonly GoalRecord[],
  goal: Goal | null,
  today: string,
): Overview {
  const averages = sevenDayAverage(records, today)
  const [weight, ...secondary] = METRICS.map((config) =>
    buildRow(config, averages, goal, today),
  )

  return {
    emptyAccount: records.length === 0,
    secondary: secondary.filter((row) => row.target !== null),
    weight,
  }
}
