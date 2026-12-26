import {
  hasSameTargets,
  validateGoalAgainstStart,
  validateGoalInput,
  type GoalField,
  type GoalValidation,
} from "@domain/goal"
import type { ErrorParams } from "@contracts/http"
import type {
  Goal,
  GoalMetricValues,
  GoalStartBound,
  GoalType,
} from "@contracts/goals"
import type { MessageKey, Translate } from "@domain/messages"
import { numericField, type FieldKey } from "@/lib/numeric-field"
import {
  goalField,
  secondaryTargets,
  type SecondaryTargetKey,
} from "@/lib/goal-fields"
import { METRIC_UNITS, type Units } from "@/lib/units"

export type GoalPaceChoice = "none" | "deadline" | "rate"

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

export const GOAL_TYPE_OPTIONS: Array<{ label: MessageKey; value: GoalType }> =
  [
    { label: "goal.type.lose", value: "lose" },
    { label: "goal.type.gain", value: "gain" },
    { label: "goal.type.maintain", value: "maintain" },
  ]

export const GOAL_PACE_OPTIONS: Array<{
  label: MessageKey
  value: GoalPaceChoice
}> = [
  // "No deadline" wraps at 320 px, so the option reads "None"
  { label: "goal.pace.none", value: "none" },
  { label: "goal.pace.deadline", value: "deadline" },
  { label: "goal.pace.rate", value: "rate" },
]

export const GOAL_PACE_HINTS: Record<GoalPaceChoice, MessageKey> = {
  deadline: "goal.pace.hint.deadline",
  none: "goal.pace.hint.none",
  rate: "goal.pace.hint.rate",
}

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
export function goalToForm(
  goal: Goal,
  units: Units = METRIC_UNITS,
): GoalFormState {
  const secondaryDigits = emptyGoalForm().secondaryDigits

  for (const { field, goalField, key } of secondaryTargets(units)) {
    secondaryDigits[key] = field.digits(goal[goalField])
  }

  return {
    deadline: goal.deadline ?? "",
    paceChoice:
      goal.deadline !== null
        ? "deadline"
        : goal.weeklyRateKg !== null
          ? "rate"
          : "none",
    rateDigits: goalField("weeklyRateKg", units).digits(goal.weeklyRateKg),
    secondaryDigits,
    startDate: goal.startDate,
    toleranceDigits: goalField("toleranceKg", units).digits(goal.toleranceKg),
    type: goal.type,
    weightDigits: goalField("weightKg", units).digits(goal.targetWeightKg),
  }
}

/**
 * Maintain has no pace, so choosing it clears the pace and sets the target to the current weight when there is one; leaving it drops the tolerance, which only Maintain uses.
 * @param currentWeightKg the start reference at the form's start date
 */
export function setGoalType(
  state: GoalFormState,
  type: GoalType,
  currentWeightKg: number | null = null,
  units: Units = METRIC_UNITS,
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
          : goalField("weightKg", units).digits(currentWeightKg),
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

/** Whether the form differs from its starting state. */
export function isGoalDirty(
  state: GoalFormState,
  initial: GoalFormState,
): boolean {
  const { secondaryDigits, ...rest } = state
  const { secondaryDigits: initialSecondary, ...initialRest } = initial

  return (
    (Object.keys(rest) as Array<keyof typeof rest>).some(
      (key) => rest[key] !== initialRest[key],
    ) ||
    (Object.keys(secondaryDigits) as SecondaryTargetKey[]).some(
      (key) => secondaryDigits[key] !== initialSecondary[key],
    )
  )
}

/** The reference query's state as the draft needs it. */
type StartReferenceQuery = {
  data: GoalMetricValues | undefined
  isFetching: boolean
  isPlaceholderData: boolean
}

/**
 * The start reference the checks and the saved goal use: today's when the goal starts today, else the chosen day's.
 * Saving waits (`isLoading`) while that day's loads, and a placeholder from the previous day still counts as loading.
 */
export function resolveStartReference(input: {
  atStart: StartReferenceQuery
  startDate: string
  today: string
  todayReference: GoalMetricValues
}): { isLoading: boolean; startReference: GoalMetricValues | null } {
  const { atStart, startDate, today, todayReference } = input

  if (startDate === today) {
    return { isLoading: false, startReference: todayReference }
  }

  return {
    isLoading: atStart.isFetching || atStart.isPlaceholderData,
    startReference: atStart.data ?? null,
  }
}

/** The saved goal the form edits; its stored targets are what a field left as shown keeps. */
type SavedGoal = Pick<Goal, "deadline" | "startDate"> &
  Partial<
    Pick<
      Goal,
      | "targetBodyFatPercentage"
      | "targetMusclePercentage"
      | "targetWaistCm"
      | "targetWeightKg"
      | "toleranceKg"
      | "weeklyRateKg"
    >
  >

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
  saved: SavedGoal | null = null,
  units: Units = METRIC_UNITS,
): GoalFormValidation {
  const draft: Record<string, unknown> = {
    targetWeightKg: goalField("weightKg", units).stored(
      state.weightDigits,
      saved?.targetWeightKg,
    ),
    toleranceKg: goalField("toleranceKg", units).stored(
      state.toleranceDigits,
      saved?.toleranceKg,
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
      goalField("weeklyRateKg", units).stored(
        state.rateDigits,
        saved?.weeklyRateKg,
      ) ?? 0
  }

  for (const { field, goalField, key } of secondaryTargets(units)) {
    draft[goalField] = field.stored(
      state.secondaryDigits[key],
      saved?.[goalField],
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

/** Warns, under "Goal start", that saving changed targets with a start after the active goal's keeps that goal as a past phase instead of correcting it. */
export function goalStartHint(
  goal: Goal | null,
  result: GoalFormValidation,
  t: Translate,
): string | null {
  if (!goal || !result.ok) {
    return null
  }

  const startDate = result.value.startDate

  return startDate != null &&
    startDate > goal.startDate &&
    !hasSameTargets(goal, result.value)
    ? t("goal.start.hint")
    : null
}

/** The field each failure's limits and current value are about. */
const ERROR_FIELDS: Record<
  string,
  FieldKey | ((params: ErrorParams | undefined) => FieldKey)
> = {
  GOAL_GAIN_TARGET_NOT_ABOVE_CURRENT: "weightKg",
  GOAL_LOSE_TARGET_NOT_BELOW_CURRENT: "weightKg",
  GOAL_SECONDARY_TARGET_EQUALS_CURRENT: secondaryErrorField,
  GOAL_SECONDARY_TARGET_OUT_OF_RANGE: secondaryErrorField,
  GOAL_TARGET_WEIGHT_OUT_OF_RANGE: "weightKg",
  GOAL_WEEKLY_RATE_TOO_SMALL: "weeklyRateKg",
}

function secondaryErrorField(params: ErrorParams | undefined): FieldKey {
  return params?.metric === "waist"
    ? "waistCm"
    : params?.metric === "muscle"
      ? "musclePercentage"
      : "bodyFatPercentage"
}

/**
 * The failure's params in the account's units: the domain states limits and current values in kg and cm, which the message shows with `unit`.
 */
export function goalErrorParams(
  failure: { code: string; params?: ErrorParams },
  units: Units,
): ErrorParams | undefined {
  const { params } = failure
  const entry = ERROR_FIELDS[failure.code]

  if (entry === undefined) {
    return params
  }

  const field = numericField(
    typeof entry === "function" ? entry(params) : entry,
    units,
  )
  const { max, min } = field.limit
  const shown: ErrorParams = { ...params, unit: field.input.unit }

  if (params?.min !== undefined) {
    shown.min = min ?? Number(params.min)
  }

  if (params?.max !== undefined) {
    shown.max = max ?? Number(params.max)
  }

  if (params?.current !== undefined) {
    shown.current = field.shown(Number(params.current)) ?? params.current
  }

  return shown
}
