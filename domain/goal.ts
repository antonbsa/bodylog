import type {
  Goal,
  GoalInput,
  GoalMetric,
  GoalMetricStatus,
  GoalMetricValues,
  GoalStartBound,
  GoalType,
} from "../contracts/goals"
import { MEASUREMENT_LIMITS, isWithinMeasurementLimit } from "./measurement"
import { addDays, daysBetween, isDateOnly } from "./date"
import { roundToTwoDecimals } from "./numeric"

/** Margins that absorb daily noise around the expected value on a pace and around a Manter secondary target (ADR 0054). */
export const GOAL_MARGIN = {
  weight: 0.3,
  bodyFat: 0.3,
  muscle: 0.3,
  waist: 0.5,
} as const satisfies Record<GoalMetric, number>

const MIN_WEEKLY_RATE_KG = 0.01

export type { GoalMetricValues }

/** The minimal measurement shape the averages read; a full `Measurement` satisfies it. */
export type GoalRecord = {
  date: string
  weightKg: number
  bodyFatPercentage?: number | null
  musclePercentage?: number | null
  waistCm?: number | null
}

export type GoalField =
  | "type"
  | "targetWeightKg"
  | "toleranceKg"
  | "deadline"
  | "weeklyRateKg"
  | "targetBodyFatPercentage"
  | "targetMusclePercentage"
  | "targetWaistCm"
  | "startDate"

export type GoalValidation =
  | { ok: true; value: GoalInput }
  | { ok: false; field: GoalField; message: string }

const GOAL_TYPES: readonly GoalType[] = ["lose", "gain", "maintain"]

// Averages and start reference

const METRIC_KEYS = [
  "weightKg",
  "bodyFatPercentage",
  "musclePercentage",
  "waistCm",
] as const

/** Per-metric mean of the non-null values over the calendar window `endDate - 6 .. endDate`, not the last 7 records. */
export function sevenDayAverage(
  records: readonly GoalRecord[],
  endDate: string,
): GoalMetricValues {
  const windowStart = addDays(endDate, -6)
  const inWindow = records.filter(
    (record) => record.date >= windowStart && record.date <= endDate,
  )
  const result: GoalMetricValues = {
    weightKg: null,
    bodyFatPercentage: null,
    musclePercentage: null,
    waistCm: null,
  }

  for (const key of METRIC_KEYS) {
    const values = inWindow
      .map((record) => record[key])
      .filter((value): value is number => value != null)

    if (values.length > 0) {
      result[key] = roundToTwoDecimals(
        values.reduce((sum, value) => sum + value, 0) / values.length,
      )
    }
  }

  return result
}

/** Per metric: the 7-day average ending `date`, else the latest value on or before it, else null. Secondary metrics then fall back to their first value after `date`. */
export function startReference(
  records: readonly GoalRecord[],
  date: string,
): GoalMetricValues {
  const average = sevenDayAverage(records, date)
  const byDate = [...records].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  )
  const latestFirst = byDate.filter((record) => record.date <= date).reverse()
  const after = byDate.filter((record) => record.date > date)
  const result = { ...average }

  for (const key of METRIC_KEYS) {
    if (result[key] === null) {
      result[key] =
        latestFirst.find((record) => record[key] != null)?.[key] ?? null
    }

    // Weight never looks ahead: a goal can't start before the first weight record
    if (result[key] === null && key !== "weightKg") {
      result[key] = after.find((record) => record[key] != null)?.[key] ?? null
    }
  }

  return result
}

/** The start reference of a goal saved again at its own start: a value whose records were since deleted falls back to the one the goal stored, so the goal stays editable. */
export function keptStartReference(
  reference: GoalMetricValues,
  goal: Goal,
): GoalMetricValues {
  return {
    weightKg: reference.weightKg ?? goal.startWeightKg,
    bodyFatPercentage:
      reference.bodyFatPercentage ?? goal.startBodyFatPercentage,
    musclePercentage: reference.musclePercentage ?? goal.startMusclePercentage,
    waistCm: reference.waistCm ?? goal.startWaistCm,
  }
}

// Validation

const SECONDARY_FIELDS = [
  {
    field: "targetBodyFatPercentage",
    limit: "bodyFatPercentage",
    label: "gordura corporal",
    start: "bodyFatPercentage",
  },
  {
    field: "targetMusclePercentage",
    limit: "musclePercentage",
    label: "músculo",
    start: "musclePercentage",
  },
  {
    field: "targetWaistCm",
    limit: "waistCm",
    label: "cintura",
    start: "waistCm",
  },
] as const

function fail(field: GoalField, message: string): GoalValidation {
  return { ok: false, field, message }
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function isUnset(value: unknown): boolean {
  return value === undefined || value === null
}

/** Messages are pt-BR, so decimals use a comma. */
function decimalComma(value: number): string {
  return String(value).replace(".", ",")
}

function limitMessage(
  label: string,
  limit: { min: number; max: number },
): string {
  return `${label} precisa estar entre ${decimalComma(limit.min)} e ${decimalComma(limit.max)}.`
}

/** `YYYY-MM-DD` as the `DD/MM/AAAA` the messages show. */
function formatDateBr(date: string): string {
  const [year, month, day] = date.split("-")

  return `${day}/${month}/${year}`
}

/**
 * What the form knows: shape, limits and the pace rules. Returns the normalized input, with unset fields as null. `minStart` is the first day a goal may start, null when unbounded.
 * `saved` is the active goal: its deadline stays accepted once past, and its start before `minStart` (its first records deleted), so it can still be edited.
 */
export function validateGoalInput(
  input: unknown,
  today: string,
  minStart: GoalStartBound | null = null,
  saved: Pick<Goal, "deadline" | "startDate"> | null = null,
): GoalValidation {
  const raw = (
    typeof input === "object" && input !== null ? input : {}
  ) as Record<string, unknown>
  const type = raw.type as GoalType

  if (!GOAL_TYPES.includes(type)) {
    return fail("type", "Escolha Perder, Ganhar ou Manter.")
  }

  if (!isNumber(raw.targetWeightKg)) {
    return fail("targetWeightKg", "Informe o peso alvo.")
  }

  if (!isWithinMeasurementLimit("weightKg", raw.targetWeightKg)) {
    return fail(
      "targetWeightKg",
      limitMessage("O peso alvo", MEASUREMENT_LIMITS.weightKg),
    )
  }

  const value: GoalInput = {
    type,
    targetWeightKg: raw.targetWeightKg,
    toleranceKg: null,
    deadline: null,
    weeklyRateKg: null,
    targetBodyFatPercentage: null,
    targetMusclePercentage: null,
    targetWaistCm: null,
  }

  if (type === "maintain") {
    if (!isNumber(raw.toleranceKg) || raw.toleranceKg <= 0) {
      return fail("toleranceKg", "Informe uma tolerância maior que zero.")
    }

    if (!isUnset(raw.deadline) || !isUnset(raw.weeklyRateKg)) {
      return fail("deadline", "Manter peso não tem prazo nem ritmo semanal.")
    }

    value.toleranceKg = raw.toleranceKg
  } else {
    if (!isUnset(raw.deadline) && !isUnset(raw.weeklyRateKg)) {
      return fail("deadline", "Escolha prazo ou ritmo semanal, não os dois.")
    }

    if (!isUnset(raw.deadline)) {
      if (!isDateOnly(raw.deadline)) {
        return fail("deadline", "Informe um prazo válido.")
      }

      if (raw.deadline <= today && raw.deadline !== saved?.deadline) {
        return fail("deadline", "O prazo precisa ser uma data futura.")
      }

      value.deadline = raw.deadline
    }

    if (!isUnset(raw.weeklyRateKg)) {
      if (!isNumber(raw.weeklyRateKg) || raw.weeklyRateKg <= 0) {
        return fail("weeklyRateKg", "Informe um ritmo semanal maior que zero.")
      }

      // The form's two-decimal precision; a smaller rate would imply a deadline beyond the Date range
      if (raw.weeklyRateKg < MIN_WEEKLY_RATE_KG) {
        return fail(
          "weeklyRateKg",
          "Informe um ritmo semanal de pelo menos 0,01 kg.",
        )
      }

      value.weeklyRateKg = raw.weeklyRateKg
    }
  }

  for (const { field, limit, label } of SECONDARY_FIELDS) {
    const target = raw[field]

    if (isUnset(target)) {
      continue
    }

    if (!isNumber(target) || !isWithinMeasurementLimit(limit, target)) {
      return fail(
        field,
        limitMessage(`O alvo de ${label}`, MEASUREMENT_LIMITS[limit]),
      )
    }

    value[field] = target
  }

  // An absent start means today, which a previous goal ending later (time zone moved back) can still rule out
  const startDate = isUnset(raw.startDate) ? today : raw.startDate

  if (!isDateOnly(startDate)) {
    return fail("startDate", "Informe uma data de início válida.")
  }

  if (startDate > today) {
    return fail("startDate", "A data de início não pode ser no futuro.")
  }

  if (
    minStart !== null &&
    startDate < minStart.date &&
    startDate !== saved?.startDate
  ) {
    return fail(
      "startDate",
      minStart.reason === "first_weight"
        ? `A meta precisa começar a partir de ${formatDateBr(minStart.date)}, data do primeiro registro de peso.`
        : `A meta precisa começar depois de ${formatDateBr(addDays(minStart.date, -1))}, quando a meta anterior terminou.`,
    )
  }

  // Only a saved deadline can be past, so only it can fall on or before the start
  if (value.deadline != null && value.deadline <= startDate) {
    return fail("startDate", "A meta precisa começar antes do prazo.")
  }

  if (!isUnset(raw.startDate)) {
    value.startDate = startDate
  }

  return { ok: true, value }
}

/** Whether the input keeps the goal's targets and pace, so a save differs at most in its start date. */
export function hasSameTargets(goal: Goal, input: GoalInput): boolean {
  return (
    goal.type === input.type &&
    goal.targetWeightKg === input.targetWeightKg &&
    goal.toleranceKg === (input.toleranceKg ?? null) &&
    goal.deadline === (input.deadline ?? null) &&
    goal.weeklyRateKg === (input.weeklyRateKg ?? null) &&
    goal.targetBodyFatPercentage === (input.targetBodyFatPercentage ?? null) &&
    goal.targetMusclePercentage === (input.targetMusclePercentage ?? null) &&
    goal.targetWaistCm === (input.targetWaistCm ?? null)
  )
}

/** What needs the start reference: a start weight and the side of each target. A secondary target with no start value is allowed and tracked by distance only. */
export function validateGoalAgainstStart(
  input: GoalInput,
  start: GoalMetricValues,
): GoalValidation {
  if (start.weightKg === null) {
    return fail(
      "targetWeightKg",
      "Registre uma medida antes de definir uma meta.",
    )
  }

  if (input.type === "lose" && input.targetWeightKg >= start.weightKg) {
    return fail(
      "targetWeightKg",
      `Para perder peso, a meta precisa ser menor que o peso atual (${decimalComma(start.weightKg)} kg).`,
    )
  }

  if (input.type === "gain" && input.targetWeightKg <= start.weightKg) {
    return fail(
      "targetWeightKg",
      `Para ganhar peso, a meta precisa ser maior que o peso atual (${decimalComma(start.weightKg)} kg).`,
    )
  }

  for (const { field, label, start: startKey } of SECONDARY_FIELDS) {
    const target = input[field]
    const startValue = start[startKey]

    if (target == null || startValue === null) {
      continue
    }

    if (target === startValue) {
      return fail(
        field,
        `O alvo de ${label} precisa ser diferente do valor atual (${decimalComma(startValue)}).`,
      )
    }
  }

  return { ok: true, value: input }
}

// Expected line and status

export type GoalDirection = "down" | "up"

// The one place the app reads a direction into a body metric: the owner's call, since a Manter target there is a limit, not a destination (ADR 0054)
const MAINTAIN_SECONDARY_DIRECTION = {
  bodyFat: "down",
  muscle: "up",
  waist: "down",
} as const satisfies Record<Exclude<GoalMetric, "weight">, GoalDirection>

/** Direction of a secondary target: where the target lies relative to its start. */
export function secondaryDirection(
  start: number,
  target: number,
): GoalDirection {
  return target < start ? "down" : "up"
}

const MEASUREMENT_GOAL_METRIC: Partial<Record<string, GoalMetric>> = {
  bodyFatPercentage: "bodyFat",
  musclePercentage: "muscle",
  waistCm: "waist",
  weightKg: "weight",
}

/** The goal metric a measurement field can be targeted as; null for fields a goal never targets. */
export function goalMetricOf(field: string): GoalMetric | null {
  return MEASUREMENT_GOAL_METRIC[field] ?? null
}

/** The metric's target on the goal; null without one. */
export function targetOf(goal: Goal, metric: GoalMetric): number | null {
  switch (metric) {
    case "weight":
      return goal.targetWeightKg
    case "bodyFat":
      return goal.targetBodyFatPercentage
    case "muscle":
      return goal.targetMusclePercentage
    case "waist":
      return goal.targetWaistCm
  }
}

/** The metric's start reference stored on the goal; null without one. */
export function startOf(goal: Goal, metric: GoalMetric): number | null {
  switch (metric) {
    case "weight":
      return goal.startWeightKg
    case "bodyFat":
      return goal.startBodyFatPercentage
    case "muscle":
      return goal.startMusclePercentage
    case "waist":
      return goal.startWaistCm
  }
}

/** Null for Manter weight (a band, not a direction) and for metrics without a target or, outside Manter, a start. A Manter secondary keeps the side of its limit: up for a floor, down for a ceiling. */
export function goalDirection(
  goal: Goal,
  metric: GoalMetric,
): GoalDirection | null {
  const target = targetOf(goal, metric)

  if (target === null) {
    return null
  }

  if (metric === "weight") {
    return goal.type === "lose" ? "down" : goal.type === "gain" ? "up" : null
  }

  if (goal.type === "maintain") {
    return MAINTAIN_SECONDARY_DIRECTION[metric]
  }

  const start = startOf(goal, metric)

  return start === null ? null : secondaryDirection(start, target)
}

/** The goal's deadline, or the date implied by its weekly rate (rounded up to a whole day); null with neither. Secondary targets inherit it. */
export function effectiveDeadline(goal: Goal): string | null {
  if (goal.deadline !== null) {
    return goal.deadline
  }

  if (goal.weeklyRateKg !== null) {
    const weeks =
      Math.abs(goal.targetWeightKg - goal.startWeightKg) / goal.weeklyRateKg

    return addDays(goal.startDate, Math.ceil(weeks * 7))
  }

  return null
}

/** Today's value on the straight line from the start reference to the target; null when the goal has no pace or the metric no target. Clamped to the target once the date passes the deadline. */
export function expectedValue(
  goal: Goal,
  metric: GoalMetric,
  date: string,
): number | null {
  const target = targetOf(goal, metric)
  const start = startOf(goal, metric)

  if (target === null || start === null || goal.type === "maintain") {
    return null
  }

  const elapsedDays = Math.max(0, daysBetween(goal.startDate, date))

  if (metric === "weight" && goal.weeklyRateKg !== null) {
    const travelled = (goal.weeklyRateKg * elapsedDays) / 7
    const distance = Math.abs(target - start)
    const sign = target < start ? -1 : 1

    return start + sign * Math.min(travelled, distance)
  }

  const deadline = effectiveDeadline(goal)

  if (deadline === null) {
    return null
  }

  const totalDays = daysBetween(goal.startDate, deadline)

  if (totalDays <= 0) {
    return target
  }

  return start + (target - start) * Math.min(elapsedDays / totalDays, 1)
}

/** A Manter metric's accepted range. Weight: target ± tolerance. Muscle: a floor, body fat and waist: a ceiling, each eased by the margin. Null for weight without a tolerance; a missing bound is open. */
export function maintainRange(
  goal: Goal,
  metric: GoalMetric,
): { min: number | null; max: number | null; margin: number } | null {
  const target = targetOf(goal, metric)

  if (target === null) {
    return null
  }

  const margin = metric === "weight" ? goal.toleranceKg : GOAL_MARGIN[metric]

  if (margin === null) {
    return null
  }

  // Rounded so a value exactly on the edge isn't pushed out by float noise
  const min = roundToTwoDecimals(target - margin)
  const max = roundToTwoDecimals(target + margin)

  if (metric === "weight") {
    return { min, max, margin }
  }

  return MAINTAIN_SECONDARY_DIRECTION[metric] === "up"
    ? { min, max: null, margin }
    : { min: null, max, margin }
}

/** Status of one metric against the goal, by precedence: reached, deadline passed, pace, distance only. Null when the metric has no target. */
export function goalMetricStatus(
  goal: Goal,
  metric: GoalMetric,
  current: number,
  today: string,
): GoalMetricStatus | null {
  const target = targetOf(goal, metric)

  if (target === null) {
    return null
  }

  const remaining = roundToTwoDecimals(Math.abs(target - current))

  if (goal.type === "maintain") {
    const range = maintainRange(goal, metric)

    if (!range) {
      return { status: "distance_only", remaining, expected: null }
    }

    if (
      (range.min === null || current >= range.min) &&
      (range.max === null || current <= range.max)
    ) {
      return { status: "in_band", remaining, expected: null }
    }

    // Short of a floor or ceiling it may not have reached yet, so it isn't "out"
    return {
      status:
        range.min !== null && range.max !== null
          ? "out_of_band"
          : "distance_only",
      remaining,
      expected: null,
    }
  }

  const direction = goalDirection(goal, metric)

  if (
    direction !== null &&
    (direction === "down" ? current <= target : current >= target)
  ) {
    return { status: "reached", remaining: 0, expected: null }
  }

  const deadline = effectiveDeadline(goal)

  if (deadline !== null && today > deadline) {
    return { status: "deadline_passed", remaining, expected: null }
  }

  const expected = expectedValue(goal, metric, today)

  if (expected === null || direction === null) {
    return { status: "distance_only", remaining, expected: null }
  }

  // Rounded so a difference of exactly the margin isn't pushed out by float noise
  const difference = Math.round((current - expected) * 1000) / 1000
  const margin = GOAL_MARGIN[metric]
  const ahead = direction === "down" ? -difference : difference
  const status =
    ahead > margin ? "ahead" : ahead < -margin ? "behind" : "on_pace"

  return { status, remaining, expected: roundToTwoDecimals(expected) }
}
