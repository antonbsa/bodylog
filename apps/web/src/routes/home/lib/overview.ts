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
  withAccountUnits,
  type CatalogEntry,
  type CatalogMetricKey,
} from "@/lib/metric-catalog"
import { translatorFor, type MessageKey } from "@/lib/language"
import { formatOneDecimal } from "@/lib/number-format"
import { METRIC_UNITS, toDisplayValue, type Units } from "@/lib/units"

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
  /** "X unit to go"; null once reached and for maintain bands. */
  remaining: string | null
  status: { kind: GoalStatusKind; label: string; tone: GoalTone } | null
  /** Formatted target with its unit, null without a goal target. */
  target: string | null
  /** How a secondary row states its target: "→ 12.0 %", or for a maintain goal "min. 43.0 %" or "max. 18.0 %"; null without a goal target. */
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

const STATUS_LABEL_KEY: Partial<Record<GoalStatusKind, MessageKey>> = {
  ahead: "overview.status.ahead",
  behind: "overview.status.behind",
  deadline_passed: "overview.status.deadline_passed",
  in_band: "overview.status.in_band",
  on_pace: "overview.status.on_pace",
  out_of_band: "overview.status.out_of_band",
  reached: "overview.status.reached",
}

function clampFraction(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** Formats a stored kg or cm value of the row's metric in the account's units. */
type ShowValue = (value: number) => string

function buildTrack(
  language: Language,
  config: CatalogEntry,
  show: ShowValue,
  metric: GoalMetric,
  goal: Goal,
  target: number,
  current: number,
  expected: number | null,
): OverviewTrack | null {
  const format = (value: number) => `${show(value)} ${config.unit}`

  if (goal.type === "maintain") {
    const range = maintainRange(goal, metric)

    if (!range) {
      return null
    }

    const { margin, max, min } = range
    const fraction = (value: number) =>
      clampFraction(0.5 + (value - target) / (2 * BAND_SPAN * margin))

    const t = translatorFor(language)

    return {
      caption:
        min === null
          ? t("overview.caption.max", { value: format(max ?? target) })
          : max === null
            ? t("overview.caption.min", { value: format(min) })
            : t("overview.caption.range", {
                max: format(max),
                min: show(min),
              }),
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
  show: ShowValue,
  metric: GoalMetric,
  goal: Goal,
  target: number,
): string {
  const value = `${show(target)} ${config.unit}`
  const range = goal.type === "maintain" ? maintainRange(goal, metric) : null
  const t = translatorFor(language)

  if (range?.min === null) {
    return t("overview.target.max", { value })
  }

  if (range?.max === null) {
    return t("overview.target.min", { value })
  }

  return t("overview.target.reach", { value })
}

function buildRow(
  language: Language,
  progress: GoalMetricProgress,
  goal: Goal | null,
  units: Units,
): OverviewRow {
  const { current, expected, metric, remaining, status, target } = progress
  const key = OVERVIEW_CATALOG_KEYS[metric]
  const config = withAccountUnits(key, METRIC_CATALOG[key], units)
  const show: ShowValue = (value) =>
    formatOneDecimal(language, toDisplayValue(key, value, units))
  const t = translatorFor(language)
  const labelKey = status ? STATUS_LABEL_KEY[status] : undefined

  return {
    average: current === null ? OVERVIEW_MISSING : show(current),
    label: config.label(t),
    metric,
    remaining:
      remaining === null
        ? null
        : t("overview.remaining", {
            unit: config.changeUnit,
            value: show(remaining),
          }),
    status:
      status && labelKey
        ? { kind: status, label: t(labelKey), tone: getStatusTone(status) }
        : null,
    target: target === null ? null : `${show(target)} ${config.unit}`,
    targetLabel:
      goal && target !== null
        ? buildTargetLabel(language, config, show, metric, goal, target)
        : null,
    track:
      goal && status && target !== null && current !== null
        ? buildTrack(
            language,
            config,
            show,
            metric,
            goal,
            target,
            current,
            expected,
          )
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
  units: Units = METRIC_UNITS,
): Overview {
  const progress = goalProgress(records, goal, today)

  return {
    emptyAccount: records.length === 0,
    secondary: progress.secondary.map((row) =>
      buildRow(language, row, goal, units),
    ),
    weight: buildRow(language, progress.weight, goal, units),
  }
}
