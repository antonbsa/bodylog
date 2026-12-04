import {
  validateGoalAgainstStart,
  validateGoalInput,
  type GoalField,
  type GoalValidation,
} from "../../../../domain/goal"
import type { Goal, GoalMetricValues, GoalType } from "../../../../types/goals"
import { formatDisplayDateFromIso, parseDisplayDate } from "./date-format"
import { NUMERIC_FIELDS, type NumericFieldConfig } from "./measurement-form"
import { formatFixed, formatPreciseDisplayNumber } from "./number-format"
import { maskedDigitsToNumber, numberToMaskedDigits } from "./numeric-mask"

export type GoalPaceChoice = "none" | "deadline" | "rate"

export type SecondaryTargetKey =
  | "bodyFatPercentage"
  | "musclePercentage"
  | "waistCm"

/** Masked digits per field, and the deadline as typed (`dd/mm/aaaa`); a secondary target exists in the form exactly while its key is present. */
export type GoalFormState = {
  deadline: string
  paceChoice: GoalPaceChoice
  rateDigits: string
  secondaryDigits: Partial<Record<SecondaryTargetKey, string>>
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
  { label: "Sem prazo", value: "none" },
  { label: "Prazo", value: "deadline" },
  { label: "Ritmo", value: "rate" },
]

/** The line under the pace choice; it fills the space Manter's tolerance hint takes, so switching type keeps the layout. */
export const GOAL_PACE_HINTS: Record<GoalPaceChoice, string> = {
  deadline: "O peso alvo tem uma data para ser atingido.",
  none: "Acompanha só a distância até o peso alvo.",
  rate: "Quanto o peso muda por semana até o alvo.",
}

export const GOAL_TOLERANCE_HINT = "Faixa: peso alvo menos e mais a tolerância."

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

export const GOAL_RATE_FIELD: NumericFieldConfig = {
  decimals: 2,
  label: "Ritmo semanal",
  maxDigits: 3,
  unit: "kg/semana",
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

export function emptyGoalForm(): GoalFormState {
  return {
    deadline: "",
    paceChoice: "none",
    rateDigits: "",
    secondaryDigits: {},
    toleranceDigits: "",
    type: "lose",
    weightDigits: "",
  }
}

/** The form's starting state for editing an existing goal. */
export function goalToForm(goal: Goal): GoalFormState {
  const secondaryDigits: GoalFormState["secondaryDigits"] = {}

  for (const { field, goalField, key } of SECONDARY_TARGETS) {
    const value = goal[goalField]

    if (value !== null) {
      secondaryDigits[key] = numberToMaskedDigits(value, field.decimals)
    }
  }

  return {
    deadline: goal.deadline ? formatDisplayDateFromIso(goal.deadline) : "",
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
 * @param currentWeightKg the start reference a goal saved today would get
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

export function addSecondaryTarget(
  state: GoalFormState,
  key: SecondaryTargetKey,
): GoalFormState {
  return state.secondaryDigits[key] === undefined
    ? { ...state, secondaryDigits: { ...state.secondaryDigits, [key]: "" } }
    : state
}

export function removeSecondaryTarget(
  state: GoalFormState,
  key: SecondaryTargetKey,
): GoalFormState {
  const secondaryDigits = { ...state.secondaryDigits }

  delete secondaryDigits[key]

  return { ...state, secondaryDigits }
}

/** Masks typed text as `dd/mm/aaaa`, keeping only the first 8 digits and adding each slash once a digit follows it. */
export function maskDeadlineInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8)

  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
    .filter(Boolean)
    .join("/")
}

/** The secondary targets the form doesn't hold yet, in their fixed order. */
export function availableSecondaryTargets(state: GoalFormState) {
  return SECONDARY_TARGETS.filter(
    ({ key }) => state.secondaryDigits[key] === undefined,
  )
}

/**
 * Validates the form with the same rules the API runs, including the start checks when the reference is loaded, and returns the request body on success.
 * A pace or target the user chose but left empty is sent as 0 (or the raw text for a date), so the domain flags it instead of treating it as unset.
 */
export function validateGoalForm(
  state: GoalFormState,
  today: string,
  startReference: GoalMetricValues | null = null,
): GoalValidation {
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

  if (state.paceChoice === "deadline") {
    draft.deadline = parseDisplayDate(state.deadline) ?? state.deadline
  } else if (state.paceChoice === "rate") {
    draft.weeklyRateKg =
      maskedDigitsToNumber(state.rateDigits, GOAL_RATE_FIELD.decimals) ?? 0
  }

  for (const { field, goalField, key } of SECONDARY_TARGETS) {
    const digits = state.secondaryDigits[key]

    if (digits !== undefined) {
      draft[goalField] = maskedDigitsToNumber(digits, field.decimals) ?? 0
    }
  }

  const result = validateGoalInput(draft, today)

  return result.ok && startReference
    ? validateGoalAgainstStart(result.value, startReference)
    : result
}

/** For Manter: a hint suggesting Perder or Ganhar when the current weight sits outside the target band. */
export function maintainBandHint(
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

  return `Atual: ${formatPreciseDisplayNumber(currentWeightKg)} kg, fora da faixa. Use ${suggestion}.`
}

export type GoalSummaryRow = { label: string; value: string }

/** The rows of the Meta card for an active goal: type and target, then tolerance or pace, then each secondary target. */
export function goalSummaryRows(goal: Goal): GoalSummaryRow[] {
  const rows: GoalSummaryRow[] = [
    {
      label: "Objetivo",
      value: `${GOAL_TYPE_OPTIONS.find(({ value }) => value === goal.type)?.label} · ${formatFixed(goal.targetWeightKg, 1)} kg`,
    },
  ]

  if (goal.type === "maintain") {
    rows.push({
      label: "Tolerância",
      value: `± ${formatFixed(goal.toleranceKg ?? 0, 1)} kg`,
    })
  } else {
    rows.push({ label: "Ritmo", value: formatGoalPace(goal) })
  }

  for (const { field, goalField } of SECONDARY_TARGETS) {
    const value = goal[goalField]

    if (value !== null) {
      rows.push({
        label: field.label,
        value: `${formatFixed(value, 1)} ${field.unit}`,
      })
    }
  }

  return rows
}

export function formatGoalPace(goal: Goal): string {
  if (goal.deadline !== null) {
    return `Prazo ${formatDisplayDateFromIso(goal.deadline)}`
  }

  if (goal.weeklyRateKg !== null) {
    return `${formatPreciseDisplayNumber(goal.weeklyRateKg)} kg por semana`
  }

  return "Sem prazo"
}
