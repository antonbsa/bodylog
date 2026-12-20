import {
  GOAL_MARGIN,
  effectiveDeadline,
  goalDirection,
  maintainRange,
  startOf,
  startsWithinLimit,
  type GoalRecord,
} from "@domain/goal"
import { goalProgress, type GoalMetricProgress } from "@domain/goal-progress"
import { daysBetween } from "@domain/date"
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
  /** From the start reference (0) to the target (1); `window` is today's pace window (expected value ± margin, clipped to the track), null without a pace status; `time` is the days elapsed of the way to the deadline, null without one. */
  | {
      kind: "path"
      position: number
      window: { left: number; width: number } | null
      time: { elapsed: number; total: number } | null
      from: string
      to: string
    }
  /** Manter, or a Perder or Ganhar secondary that met its limit at the start: the accepted range from `start` to `end`; the track spans three margins (weight: tolerances) each side of the target, so a two-sided range fills the middle third. */
  | {
      kind: "band"
      position: number
      start: number
      end: number
      caption: string
    }

/** Share of the track each side of a Manter target, in margins. */
const BAND_SPAN = 3

/** Margins either side of the window on the pace-only gauge, so the window fills its middle third. */
const PACE_SPAN = 3

/** What a metric's accepted variation is measured from, in the order the legend lists them: today's expected value, Manter's tolerance around the target, the margin a Manter limit is eased by, or why there is none. */
export const OVERVIEW_SLACK_KINDS = [
  "pace",
  "tolerance",
  "eased",
  "limit",
  "noPace",
  "none",
] as const

export type OverviewSlackKind = (typeof OVERVIEW_SLACK_KINDS)[number]

export type OverviewRow = {
  /** Formatted 7-day average, or the dash when the window has no value. */
  average: string
  label: string
  metric: GoalMetric
  /** "X unit to go"; null once reached and for maintain bands. */
  remaining: string | null
  /** How far the average may drift and still count as on pace or in range, by what it is measured from; `amount` ("± 0.3 kg") is null for the kinds without slack. Null without a goal target. */
  slack: { kind: OverviewSlackKind; amount: string | null } | null
  /** "X unit to go in N days" while a deadline is still ahead; null otherwise. */
  remainingIn: string | null
  /** Where the average sits on the pace-only gauge (0 to 1, the window being the middle third); null without a pace status. */
  pace: { position: number } | null
  status: { kind: GoalStatusKind; label: string; tone: GoalTone } | null
  /** Formatted target with its unit, null without a goal target. */
  target: string | null
  /** How a row states its target: "→ 72.0 kg" for weight, "min. 43.0 %" for muscle, "max. 18.0 %" for body fat and waist; null without a goal target. */
  targetLabel: string | null
  /** Null without a value in the window, without a start reference (Perder, Ganhar) or for Manter weight without a tolerance. */
  track: OverviewTrack | null
  unit: string
}

/** The weight bar's values for the legend dialog, formatted in the account's units and language. */
export type OverviewLegend = {
  current: string
  /** Deadline as day and month, null without one. */
  deadline: string | null
  /** Today's expected value, null without a pace window. */
  expected: string | null
  margin: string
  /** Position of the pin on the window's edge farther from the dot, null without a window. */
  windowPin: number | null
  start: string
  startDate: string
  target: string
}

export type Overview = {
  emptyAccount: boolean
  /** Null unless the weight row has a path track. */
  legend: OverviewLegend | null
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

const PACE_STATUSES: readonly GoalStatusKind[] = ["ahead", "on_pace", "behind"]

function clampFraction(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** The band of a Manter metric, or of a Perder or Ganhar secondary that met its limit at the start, which is not eased by the margin; null for a path. */
function bandRange(
  goal: Goal,
  metric: GoalMetric,
  target: number,
): ReturnType<typeof maintainRange> {
  if (goal.type === "maintain") {
    return maintainRange(goal, metric)
  }

  if (metric === "weight" || !startsWithinLimit(goal, metric)) {
    return null
  }

  const margin = GOAL_MARGIN[metric]

  return goalDirection(goal, metric) === "up"
    ? { min: target, max: null, margin }
    : { min: null, max: target, margin }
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
  today: string,
  status: GoalStatusKind,
): OverviewTrack | null {
  const format = (value: number) => `${show(value)} ${config.unit}`

  const range = bandRange(goal, metric, target)

  if (goal.type === "maintain" && !range) {
    return null
  }

  if (range) {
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
  const margin = GOAL_MARGIN[metric]
  // `fraction` clips to the track: near the start or the deadline part of the window falls outside it
  const edges =
    expected !== null && PACE_STATUSES.includes(status)
      ? [fraction(expected - margin), fraction(expected + margin)]
      : null
  const totalDays = deadline ? daysBetween(goal.startDate, deadline) : 0

  return {
    from: `${format(start)} · ${formatDayMonth(language, goal.startDate)}`,
    kind: "path",
    position: fraction(current),
    time:
      deadline && totalDays > 0
        ? {
            elapsed: Math.min(
              totalDays,
              Math.max(0, daysBetween(goal.startDate, today)),
            ),
            total: totalDays,
          }
        : null,
    to: deadline
      ? `${format(target)} · ${formatDayMonth(language, deadline)}`
      : format(target),
    window: edges
      ? {
          left: Math.min(...edges),
          width: Math.abs(edges[1] - edges[0]),
        }
      : null,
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
  const t = translatorFor(language)

  if (metric !== "weight") {
    return goalDirection(goal, metric) === "up"
      ? t("overview.target.min", { value })
      : t("overview.target.max", { value })
  }

  return t("overview.target.reach", { value })
}

/** The accepted variation of a targeted metric for every goal shape: the margin around today's expected value, Manter's band, or none when the metric has no pace. */
function buildSlack(
  config: CatalogEntry,
  show: ShowValue,
  metric: GoalMetric,
  goal: Goal,
): NonNullable<OverviewRow["slack"]> {
  const amount = (value: number) => `± ${show(value)} ${config.changeUnit}`

  if (goal.type === "maintain") {
    const range = maintainRange(goal, metric)

    if (!range) {
      return { amount: null, kind: "none" }
    }

    return {
      amount: amount(range.margin),
      kind: metric === "weight" ? "tolerance" : "eased",
    }
  }

  if (metric !== "weight" && startsWithinLimit(goal, metric)) {
    return { amount: null, kind: "limit" }
  }

  // A secondary target without a start value is tracked by distance only: no expected value
  if (!effectiveDeadline(goal) || startOf(goal, metric) === null) {
    return { amount: null, kind: "noPace" }
  }

  return { amount: amount(GOAL_MARGIN[metric]), kind: "pace" }
}

/** Pace-only gauge: the window is the middle third, behind to its left and ahead to its right, a third of the way per margin on each side. */
function buildPace(
  goal: Goal,
  metric: GoalMetric,
  current: number,
  expected: number,
): { position: number } {
  const aheadBy =
    goalDirection(goal, metric) === "down"
      ? expected - current
      : current - expected

  return {
    position: clampFraction(
      0.5 + aheadBy / (2 * PACE_SPAN * GOAL_MARGIN[metric]),
    ),
  }
}

function buildRow(
  language: Language,
  progress: GoalMetricProgress,
  goal: Goal | null,
  units: Units,
  today: string,
): OverviewRow {
  const { current, expected, metric, remaining, status, target } = progress
  const key = OVERVIEW_CATALOG_KEYS[metric]
  const config = withAccountUnits(key, METRIC_CATALOG[key], units)
  const show: ShowValue = (value) =>
    formatOneDecimal(language, toDisplayValue(key, value, units))
  const t = translatorFor(language)
  const labelKey = status ? STATUS_LABEL_KEY[status] : undefined
  const track =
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
          today,
          status,
        )
      : null
  const daysLeft =
    track?.kind === "path" && track.time
      ? track.time.total - track.time.elapsed
      : 0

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
    remainingIn:
      remaining !== null && daysLeft > 0
        ? t("overview.remainingIn", {
            count: daysLeft,
            unit: config.changeUnit,
            value: show(remaining),
          })
        : null,
    pace:
      goal &&
      track?.kind === "path" &&
      track.window !== null &&
      current !== null &&
      expected !== null
        ? buildPace(goal, metric, current, expected)
        : null,
    slack:
      goal && target !== null ? buildSlack(config, show, metric, goal) : null,
    status:
      status && labelKey
        ? { kind: status, label: t(labelKey), tone: getStatusTone(status) }
        : null,
    target: target === null ? null : `${show(target)} ${config.unit}`,
    targetLabel:
      goal && target !== null
        ? buildTargetLabel(language, config, show, metric, goal, target)
        : null,
    track,
    unit: config.unit,
  }
}

/** The weight bar's values for the legend; null unless the weight row has a path track. */
function buildLegend(
  language: Language,
  progress: GoalMetricProgress,
  weight: OverviewRow,
  goal: Goal | null,
  units: Units,
): OverviewLegend | null {
  const { track } = weight
  const start = goal ? startOf(goal, "weight") : null

  if (!goal || track?.kind !== "path" || start === null) {
    return null
  }

  const key = OVERVIEW_CATALOG_KEYS.weight
  const unit = withAccountUnits(key, METRIC_CATALOG[key], units).unit
  const show = (value: number) =>
    `${formatOneDecimal(language, toDisplayValue(key, value, units))} ${unit}`
  const deadline = effectiveDeadline(goal)
  const { window } = track
  // The pin sits on the edge farther from the dot, so it doesn't cover it
  const windowPin = window
    ? track.position >= window.left + window.width / 2
      ? window.left
      : window.left + window.width
    : null

  return {
    current: `${weight.average} ${unit}`,
    deadline: deadline ? formatDayMonth(language, deadline) : null,
    expected:
      window && progress.expected !== null ? show(progress.expected) : null,
    margin: show(GOAL_MARGIN.weight),
    start: show(start),
    startDate: formatDayMonth(language, goal.startDate),
    target: weight.target ?? "",
    windowPin,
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
  const weight = buildRow(language, progress.weight, goal, units, today)

  return {
    emptyAccount: records.length === 0,
    legend: buildLegend(language, progress.weight, weight, goal, units),
    secondary: progress.secondary.map((row) =>
      buildRow(language, row, goal, units, today),
    ),
    weight,
  }
}
