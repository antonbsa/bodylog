import {
  hasSameTargets,
  validateGoalAgainstStart,
  validateGoalInput,
  type GoalField,
  type GoalValidation,
} from "@domain/goal"
import type { Language } from "@contracts/auth"
import type {
  Goal,
  GoalMetricValues,
  GoalStartBound,
  GoalType,
} from "@contracts/goals"
import { formatDayMonth, formatDisplayDateFromIso } from "@/lib/date-format"
import { NUMERIC_FIELDS, type NumericFieldConfig } from "@/lib/measurement-form"
import {
  formatFixed,
  formatPreciseDisplayNumber,
  getDecimalSeparator,
} from "@/lib/number-format"
import {
  formatMaskedDigits,
  maskedDigitsToNumber,
  numberToMaskedDigits,
} from "@/lib/numeric-mask"

export type GoalPaceChoice = "none" | "deadline" | "rate"

export type SecondaryTargetKey =
  | "bodyFatPercentage"
  | "musclePercentage"
  | "waistCm"

/** Masked digits per field and the deadline and start as ISO dates, "" when unset; an empty secondary target means none. */
export type GoalFormState = {
  deadline: string
  paceChoice: GoalPaceChoice
  rateDigits: string
  secondaryDigits: Record<SecondaryTargetKey, string>
  startDate: string
  toleranceDigits: string
  type: GoalType
  weightDigits: string
}

export const GOAL_TYPE_OPTIONS: Array<{ label: string; value: GoalType }> = [
  { label: "Perder", value: "lose" },
  { label: "Ganhar", value: "gain" },
  { label: "Manter", value: "maintain" },
]

export const GOAL_PACE_OPTIONS: Array<{
  label: string
  value: GoalPaceChoice
}> = [
  // "Sem prazo" wraps at 320 px; the summary still reads "Sem prazo"
  { label: "Nenhum", value: "none" },
  { label: "Prazo", value: "deadline" },
  { label: "Ritmo", value: "rate" },
]

export const GOAL_PACE_HINTS: Record<GoalPaceChoice, string> = {
  deadline: "O peso alvo tem uma data para ser atingido.",
  none: "Acompanha só a distância até o peso alvo.",
  rate: "Quanto o peso muda por semana até o alvo.",
}

export const GOAL_TOLERANCE_HINT = "Para cada lado do alvo."

export const GOAL_WEIGHT_FIELD: NumericFieldConfig = {
  ...NUMERIC_FIELDS.weightKg,
  label: "Peso alvo",
}

export const GOAL_TOLERANCE_FIELD: NumericFieldConfig = {
  decimals: 1,
  label: "Tolerância",
  maxDigits: 3,
  unit: "kg",
}

// "kg" alone fits the unit column; the label says it is per week
export const GOAL_RATE_FIELD: NumericFieldConfig = {
  decimals: 2,
  label: "Ritmo semanal",
  maxDigits: 3,
  unit: "kg",
}

export const SECONDARY_TARGETS: Array<{
  field: NumericFieldConfig
  goalField: Extract<
    GoalField,
    "targetBodyFatPercentage" | "targetMusclePercentage" | "targetWaistCm"
  >
  key: SecondaryTargetKey
  /** Lowercase, for accessible names like "Remover alvo de cintura". */
  name: string
}> = [
  {
    field: { ...NUMERIC_FIELDS.bodyFatPercentage, label: "Gordura corporal" },
    goalField: "targetBodyFatPercentage",
    key: "bodyFatPercentage",
    name: "gordura corporal",
  },
  {
    field: NUMERIC_FIELDS.musclePercentage,
    goalField: "targetMusclePercentage",
    key: "musclePercentage",
    name: "músculo",
  },
  {
    field: NUMERIC_FIELDS.waistCm,
    goalField: "targetWaistCm",
    key: "waistCm",
    name: "cintura",
  },
]

/** @param startDate the goal's start, today for a new goal */
export function emptyGoalForm(startDate = ""): GoalFormState {
  return {
    deadline: "",
    paceChoice: "none",
    rateDigits: "",
    secondaryDigits: {
      bodyFatPercentage: "",
      musclePercentage: "",
      waistCm: "",
    },
    startDate,
    toleranceDigits: "",
    type: "lose",
    weightDigits: "",
  }
}

/** The form's starting state for editing an existing goal. */
export function goalToForm(goal: Goal): GoalFormState {
  const secondaryDigits = emptyGoalForm().secondaryDigits

  for (const { field, goalField, key } of SECONDARY_TARGETS) {
    secondaryDigits[key] = numberToMaskedDigits(goal[goalField], field.decimals)
  }

  return {
    deadline: goal.deadline ?? "",
    paceChoice:
      goal.deadline !== null
        ? "deadline"
        : goal.weeklyRateKg !== null
          ? "rate"
          : "none",
    rateDigits: numberToMaskedDigits(
      goal.weeklyRateKg,
      GOAL_RATE_FIELD.decimals,
    ),
    secondaryDigits,
    startDate: goal.startDate,
    toleranceDigits: numberToMaskedDigits(
      goal.toleranceKg,
      GOAL_TOLERANCE_FIELD.decimals,
    ),
    type: goal.type,
    weightDigits: numberToMaskedDigits(
      goal.targetWeightKg,
      GOAL_WEIGHT_FIELD.decimals,
    ),
  }
}

/**
 * Manter has no pace, so choosing it clears the pace and sets the target to the current weight when there is one; leaving it drops the tolerance, which only Manter uses.
 * @param currentWeightKg the start reference at the form's start date
 */
export function setGoalType(
  state: GoalFormState,
  type: GoalType,
  currentWeightKg: number | null = null,
): GoalFormState {
  if (type === "maintain") {
    return {
      ...state,
      deadline: "",
      paceChoice: "none",
      rateDigits: "",
      type,
      weightDigits:
        currentWeightKg === null
          ? state.weightDigits
          : numberToMaskedDigits(currentWeightKg, GOAL_WEIGHT_FIELD.decimals),
    }
  }

  return { ...state, toleranceDigits: "", type }
}

export function setPaceChoice(
  state: GoalFormState,
  paceChoice: GoalPaceChoice,
): GoalFormState {
  return { ...state, paceChoice }
}

/** What the form checks beyond the domain: a deadline pace chosen with no date, which the domain sees as unset. */
type GoalFormOnlyFailure = {
  code: "GOAL_DEADLINE_REQUIRED"
  field: GoalField
  ok: false
  params?: undefined
}

export type GoalFormValidation = GoalValidation | GoalFormOnlyFailure

/**
 * Validates the form with the same rules the API runs, including the start checks when the reference is loaded, and returns the request body on success.
 * A pace the user chose but left empty is sent as 0, so the domain flags it instead of treating it as unset; an empty secondary target is none.
 */
export function validateGoalForm(
  state: GoalFormState,
  today: string,
  startReference: GoalMetricValues | null = null,
  minStart: GoalStartBound | null = null,
  saved: Pick<Goal, "deadline" | "startDate"> | null = null,
): GoalFormValidation {
  const draft: Record<string, unknown> = {
    targetWeightKg: maskedDigitsToNumber(
      state.weightDigits,
      GOAL_WEIGHT_FIELD.decimals,
    ),
    toleranceKg: maskedDigitsToNumber(
      state.toleranceDigits,
      GOAL_TOLERANCE_FIELD.decimals,
    ),
    type: state.type,
  }

  if (state.startDate !== "") {
    draft.startDate = state.startDate
  }

  if (state.paceChoice === "deadline") {
    if (state.deadline === "") {
      return { code: "GOAL_DEADLINE_REQUIRED", field: "deadline", ok: false }
    }

    draft.deadline = state.deadline
  } else if (state.paceChoice === "rate") {
    draft.weeklyRateKg =
      maskedDigitsToNumber(state.rateDigits, GOAL_RATE_FIELD.decimals) ?? 0
  }

  for (const { field, goalField, key } of SECONDARY_TARGETS) {
    draft[goalField] = maskedDigitsToNumber(
      state.secondaryDigits[key],
      field.decimals,
    )
  }

  const result = validateGoalInput(draft, today, minStart, saved)

  return result.ok && startReference
    ? validateGoalAgainstStart(result.value, startReference)
    : result
}

/** The start picker's earliest day: `minStart`, or the active goal's own start when it is earlier (its first records were since deleted). */
export function earliestStart(
  minStart: GoalStartBound | null,
  goal: Goal | null,
): string | null {
  if (minStart === null) {
    return null
  }

  return goal && goal.startDate < minStart.date ? goal.startDate : minStart.date
}

/** Warns, under "Início da meta", that saving changed targets with a start after the active goal's keeps that goal as a past phase instead of correcting it. */
export function goalStartHint(
  goal: Goal | null,
  result: GoalFormValidation,
): string | null {
  if (!goal || !result.ok) {
    return null
  }

  const startDate = result.value.startDate

  return startDate != null &&
    startDate > goal.startDate &&
    !hasSameTargets(goal, result.value)
    ? "Uma data posterior inicia uma nova fase; a meta atual fica no histórico."
    : null
}

/** For Manter: a hint suggesting Perder or Ganhar when the current weight sits outside the target band. */
export function maintainBandHint(
  language: Language,
  state: GoalFormState,
  currentWeightKg: number | null,
): string | null {
  const target = maskedDigitsToNumber(
    state.weightDigits,
    GOAL_WEIGHT_FIELD.decimals,
  )
  const tolerance = maskedDigitsToNumber(
    state.toleranceDigits,
    GOAL_TOLERANCE_FIELD.decimals,
  )

  if (
    state.type !== "maintain" ||
    currentWeightKg === null ||
    target === null ||
    tolerance === null ||
    Math.abs(currentWeightKg - target) <= tolerance
  ) {
    return null
  }

  const suggestion = target < currentWeightKg ? "Perder" : "Ganhar"

  return `Atual: ${formatPreciseDisplayNumber(language, currentWeightKg)} kg, fora da faixa. Use ${suggestion}.`
}

/** The current value under a goal field, like Entry's "anterior:" hint; "" without one. */
export function currentValueHint(
  language: Language,
  value: number | null | undefined,
  decimals: number,
): string {
  return value == null
    ? ""
    : `atual: ${formatMaskedDigits(numberToMaskedDigits(value, decimals), decimals, getDecimalSeparator(language))}`
}

/** The preview's left label: the start reference is today's ("Atual") or the chosen day's ("Em DD/MM"). */
export function startReferenceLabel(
  language: Language,
  startDate: string,
  today: string,
): string {
  return startDate === today || startDate === ""
    ? "Atual"
    : `Em ${formatDayMonth(language, startDate)}`
}

export type GoalPreview = {
  current: string
  /** The distance to the target, or Manter's band; null until both ends are known. */
  detail: string | null
  target: string
}

/** The "Atual → Alvo" summary at the top of the goal page, recomputed as the form changes. */
export function goalPreview(
  language: Language,
  state: GoalFormState,
  currentWeightKg: number | null,
): GoalPreview {
  const target = maskedDigitsToNumber(
    state.weightDigits,
    GOAL_WEIGHT_FIELD.decimals,
  )
  const tolerance = maskedDigitsToNumber(
    state.toleranceDigits,
    GOAL_TOLERANCE_FIELD.decimals,
  )
  const format = (value: number | null) =>
    value === null ? "—" : formatFixed(language, value, 1)
  let detail: string | null = null

  if (state.type === "maintain") {
    if (target !== null && tolerance !== null && tolerance > 0) {
      detail = `Faixa de ${formatFixed(language, target - tolerance, 1)} a ${formatFixed(language, target + tolerance, 1)} kg`
    }
  } else if (target !== null && currentWeightKg !== null) {
    detail = `${formatFixed(language, Math.abs(target - currentWeightKg), 1)} kg até o alvo`
  }

  return {
    current: format(currentWeightKg),
    detail,
    target: format(target),
  }
}

export type GoalSummaryRow = { label: string; value: string }

/** The rows of the Meta card for an active goal: type and target, then tolerance or pace, then each secondary target. */
export function goalSummaryRows(
  language: Language,
  goal: Goal,
): GoalSummaryRow[] {
  const rows: GoalSummaryRow[] = [
    {
      label: "Objetivo",
      value: `${GOAL_TYPE_OPTIONS.find(({ value }) => value === goal.type)?.label} · ${formatFixed(language, goal.targetWeightKg, 1)} kg`,
    },
  ]

  if (goal.type === "maintain") {
    rows.push({
      label: "Tolerância",
      value: `± ${formatFixed(language, goal.toleranceKg ?? 0, 1)} kg`,
    })
  } else {
    rows.push({ label: "Ritmo", value: formatGoalPace(language, goal) })
  }

  for (const { field, goalField } of SECONDARY_TARGETS) {
    const value = goal[goalField]

    if (value !== null) {
      rows.push({
        label: field.label,
        value: `${formatFixed(language, value, 1)} ${field.unit}`,
      })
    }
  }

  return rows
}

export function formatGoalPace(language: Language, goal: Goal): string {
  if (goal.deadline !== null) {
    return `Prazo ${formatDisplayDateFromIso(language, goal.deadline)}`
  }

  if (goal.weeklyRateKg !== null) {
    return `${formatPreciseDisplayNumber(language, goal.weeklyRateKg)} kg por semana`
  }

  return "Sem prazo"
}
