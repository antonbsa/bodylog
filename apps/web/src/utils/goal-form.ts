import {
  validateGoalInput,
  type GoalField,
  type GoalValidation,
} from "../../../../domain/goal"
import type { Goal, GoalType } from "../../../../types/goals"
import { formatDisplayDateFromIso } from "./date-format"
import { NUMERIC_FIELDS, type NumericFieldConfig } from "./measurement-form"
import { formatFixed, formatPreciseDisplayNumber } from "./number-format"
import { maskedDigitsToNumber, numberToMaskedDigits } from "./numeric-mask"

export type GoalPaceChoice = "none" | "deadline" | "rate"

export type SecondaryTargetKey =
  | "bodyFatPercentage"
  | "musclePercentage"
  | "waistCm"

/** Masked digits per field; a secondary target exists in the form exactly while its key is present. */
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
  { label: "Ritmo semanal", value: "rate" },
]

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

/** Manter has no pace, so choosing it clears the pace; leaving it drops the tolerance, which only Manter uses. */
export function setGoalType(
  state: GoalFormState,
  type: GoalType,
): GoalFormState {
  if (type === "maintain") {
    return { ...state, deadline: "", paceChoice: "none", rateDigits: "", type }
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

/** The secondary targets the form doesn't hold yet, in their fixed order. */
export function availableSecondaryTargets(state: GoalFormState) {
  return SECONDARY_TARGETS.filter(
    ({ key }) => state.secondaryDigits[key] === undefined,
  )
}

/**
 * Validates the form with the same rules the API runs and returns the request body on success.
 * A pace or target the user chose but left empty is sent as 0 (or an empty date), so the domain flags it instead of treating it as unset.
 */
export function validateGoalForm(
  state: GoalFormState,
  today: string,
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
    draft.deadline = state.deadline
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

  return validateGoalInput(draft, today)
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

  for (const { field, goalField, name } of SECONDARY_TARGETS) {
    const value = goal[goalField]

    if (value !== null) {
      rows.push({
        label: `Alvo de ${name}`,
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
