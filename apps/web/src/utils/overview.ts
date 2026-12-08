import {
  effectiveDeadline,
  goalMetricStatus,
  sevenDayAverage,
  startOf,
  type GoalRecord,
} from "../../../../domain/goal"
import type {
  Goal,
  GoalMetric,
  GoalMetricValues,
  GoalStatusKind,
} from "../../../../types/goals"
import { formatDayMonth } from "./date-format"
import { getStatusTone, type GoalTone } from "./goal-tone"
import { formatOneDecimal } from "./number-format"

export const OVERVIEW_MISSING = "—"

/** Where the average sits on the goal, as fractions of the track (0 to 1). */
export type OverviewTrack =
  /** From the start reference (0) to the target (1); `expected` is today's point on the pace, null without one. */
  | {
      kind: "path"
      position: number
      expected: number | null
      from: string
      to: string
    }
  /** Manter with a tolerance: the band fills the middle third, so the track spans three tolerances each side. */
  | { kind: "band"; position: number; caption: string }

/** Share of the track each side of a Manter target, in tolerances. */
const BAND_SPAN = 3

export type OverviewRow = {
  /** Formatted 7-day average, or the dash when the window has no value. */
  average: string
  label: string
  metric: GoalMetric
  /** "Faltam X unit"; null once reached and for Manter bands. */
  remaining: string | null
  status: { kind: GoalStatusKind; label: string; tone: GoalTone } | null
  /** Formatted target with its unit, null without a goal target. */
  target: string | null
  /** Null without a value in the window, without a start reference or for Manter without a tolerance. */
  track: OverviewTrack | null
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
  deadline_passed: "Prazo encerrado",
  in_band: "Na faixa",
  on_pace: "No ritmo",
  out_of_band: "Fora da faixa",
  reached: "Meta atingida",
}

function clampFraction(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function buildTrack(
  config: (typeof METRICS)[number],
  goal: Goal,
  target: number,
  current: number,
  expected: number | null,
): OverviewTrack | null {
  const format = (value: number) => `${formatOneDecimal(value)} ${config.unit}`

  if (goal.type === "maintain") {
    if (config.metric !== "weight" || goal.toleranceKg === null) {
      return null
    }

    const tolerance = goal.toleranceKg

    return {
      caption: `Faixa de ${formatOneDecimal(target - tolerance)} a ${format(target + tolerance)}`,
      kind: "band",
      position: clampFraction(
        0.5 + (current - target) / (2 * BAND_SPAN * tolerance),
      ),
    }
  }

  const start = startOf(goal, config.metric)

  if (start === null || start === target) {
    return null
  }

  const fraction = (value: number) =>
    clampFraction((value - start) / (target - start))
  const deadline = effectiveDeadline(goal)

  return {
    expected: expected === null ? null : fraction(expected),
    from: `${format(start)} · ${formatDayMonth(goal.startDate)}`,
    kind: "path",
    position: fraction(current),
    to: deadline
      ? `${format(target)} · ${formatDayMonth(deadline)}`
      : format(target),
  }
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
    track: null,
    unit: config.unit,
  }

  if (!goal || target === null || current === null) {
    return row
  }

  const result = goalMetricStatus(goal, config.metric, current, today)

  if (!result) {
    return row
  }

  const label = STATUS_LABEL[result.status]
  const isBand = result.status === "in_band" || result.status === "out_of_band"

  return {
    ...row,
    remaining:
      result.status === "reached" || isBand
        ? null
        : `Faltam ${formatOneDecimal(result.remaining)} ${config.distanceUnit}`,
    status: label
      ? { kind: result.status, label, tone: getStatusTone(result.status) }
      : null,
    track: buildTrack(config, goal, target, current, result.expected),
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
