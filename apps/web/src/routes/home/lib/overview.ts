import {
  effectiveDeadline,
  maintainRange,
  startOf,
  type GoalRecord,
} from "@domain/goal"
import { goalProgress, type GoalMetricProgress } from "@domain/goal-progress"
import type { Language } from "@contracts/auth"
import type { Goal, GoalMetric, GoalStatusKind } from "@contracts/goals"
import { formatDayMonth } from "@/lib/date-format"
import { getStatusTone, type GoalTone } from "@/lib/goal-tone"
import {
  METRIC_CATALOG,
  type CatalogEntry,
  type CatalogMetricKey,
} from "@/lib/metric-catalog"
import { formatOneDecimal } from "@/lib/number-format"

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
  /** Manter: the accepted range from `start` to `end`; the track spans three margins (weight: tolerances) each side of the target, so a two-sided range fills the middle third. */
  | {
      kind: "band"
      position: number
      start: number
      end: number
      caption: string
    }

/** Share of the track each side of a Manter target, in margins. */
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
  /** How a secondary row states its target: "→ 12,0 %", or for Manter "mín. 43,0 %" or "máx. 18,0 %"; null without a goal target. */
  targetLabel: string | null
  /** Null without a value in the window, without a start reference (Perder, Ganhar) or for Manter weight without a tolerance. */
  track: OverviewTrack | null
  unit: string
}

export type Overview = {
  emptyAccount: boolean
  secondary: OverviewRow[]
  weight: OverviewRow
}

export const OVERVIEW_CATALOG_KEYS: Record<GoalMetric, CatalogMetricKey> = {
  weight: "weightKg",
  bodyFat: "bodyFatPercentage",
  muscle: "musclePercentage",
  waist: "waistCm",
}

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
  language: Language,
  config: CatalogEntry,
  metric: GoalMetric,
  goal: Goal,
  target: number,
  current: number,
  expected: number | null,
): OverviewTrack | null {
  const format = (value: number) =>
    `${formatOneDecimal(language, value)} ${config.unit}`

  if (goal.type === "maintain") {
    const range = maintainRange(goal, metric)

    if (!range) {
      return null
    }

    const { margin, max, min } = range
    const fraction = (value: number) =>
      clampFraction(0.5 + (value - target) / (2 * BAND_SPAN * margin))

    return {
      caption:
        min === null
          ? `Máximo ${format(max ?? target)}`
          : max === null
            ? `Mínimo ${format(min)}`
            : `Faixa de ${formatOneDecimal(language, min)} a ${format(max)}`,
      end: max === null ? 1 : fraction(max),
      kind: "band",
      position: fraction(current),
      start: min === null ? 0 : fraction(min),
    }
  }

  const start = startOf(goal, metric)

  if (start === null || start === target) {
    return null
  }

  const fraction = (value: number) =>
    clampFraction((value - start) / (target - start))
  const deadline = effectiveDeadline(goal)

  return {
    expected: expected === null ? null : fraction(expected),
    from: `${format(start)} · ${formatDayMonth(language, goal.startDate)}`,
    kind: "path",
    position: fraction(current),
    to: deadline
      ? `${format(target)} · ${formatDayMonth(language, deadline)}`
      : format(target),
  }
}

function buildTargetLabel(
  language: Language,
  config: CatalogEntry,
  metric: GoalMetric,
  goal: Goal,
  target: number,
): string {
  const value = `${formatOneDecimal(language, target)} ${config.unit}`
  const range = goal.type === "maintain" ? maintainRange(goal, metric) : null

  if (range?.min === null) {
    return `máx. ${value}`
  }

  if (range?.max === null) {
    return `mín. ${value}`
  }

  return `→ ${value}`
}

function buildRow(
  language: Language,
  progress: GoalMetricProgress,
  goal: Goal | null,
): OverviewRow {
  const { current, expected, metric, remaining, status, target } = progress
  const config = METRIC_CATALOG[OVERVIEW_CATALOG_KEYS[metric]]
  const label = status ? STATUS_LABEL[status] : undefined

  return {
    average:
      current === null ? OVERVIEW_MISSING : formatOneDecimal(language, current),
    label: config.label,
    metric,
    remaining:
      remaining === null
        ? null
        : `Faltam ${formatOneDecimal(language, remaining)} ${config.changeUnit}`,
    status:
      status && label
        ? { kind: status, label, tone: getStatusTone(status) }
        : null,
    target:
      target === null
        ? null
        : `${formatOneDecimal(language, target)} ${config.unit}`,
    targetLabel:
      goal && target !== null
        ? buildTargetLabel(language, config, metric, goal, target)
        : null,
    track:
      goal && status && target !== null && current !== null
        ? buildTrack(language, config, metric, goal, target, current, expected)
        : null,
    unit: config.unit,
  }
}

/** View model of the Home overview card: the 7-day averages with, for an active goal, each targeted metric's target, remaining distance and status. */
export function buildOverview(
  language: Language,
  records: readonly GoalRecord[],
  goal: Goal | null,
  today: string,
): Overview {
  const progress = goalProgress(records, goal, today)

  return {
    emptyAccount: records.length === 0,
    secondary: progress.secondary.map((row) => buildRow(language, row, goal)),
    weight: buildRow(language, progress.weight, goal),
  }
}
