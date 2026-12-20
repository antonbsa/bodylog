import {
  hasSameTargets,
  validateGoalAgainstStart,
  validateGoalInput,
  type GoalField,
  type GoalValidation,
} from "@domain/goal"
import { lengthLimit, weightLimit } from "@domain/units"
import type { Language } from "@contracts/auth"
import type { ErrorParams } from "@contracts/http"
import type {
  Goal,
  GoalMetricValues,
  GoalStartBound,
  GoalType,
} from "@contracts/goals"
import type { MessageKey, Translate } from "@/lib/language"
import { formatDayMonth, formatDisplayDateFromIso } from "@/lib/date-format"
import {
  NUMERIC_FIELDS,
  numericFieldConfig,
  type NumericFieldConfig,
} from "@/lib/measurement-form"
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
import {
  METRIC_UNITS,
  fromDisplayValue,
  toDisplayValue,
  toDisplayValueOrNull,
  type Units,
} from "@/lib/units"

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

/** The goal's weight, tolerance and weekly pace fields in the account's weight unit. */
export function goalWeightField(units: Units): NumericFieldConfig {
  return {
    ...numericFieldConfig("weightKg", units),
    label: "goal.weight.target",
  }
}

export function goalToleranceField(units: Units): NumericFieldConfig {
  return {
    decimals: 1,
    label: "goal.tolerance.label",
    maxDigits: 3,
    unit: units.weight,
  }
}

// The weight unit alone fits the unit column; the label says it is per week.
// lb takes 1 decimal: a 0.1 lb step is wider than the 0.01 kg storage step, so a typed pace reads back unchanged.
export function goalRateField(units: Units): NumericFieldConfig {
  return {
    decimals: units.weight === "kg" ? 2 : 1,
    label: "goal.rate.label",
    maxDigits: 3,
    unit: units.weight,
  }
}

export const GOAL_WEIGHT_FIELD = goalWeightField(METRIC_UNITS)
export const GOAL_TOLERANCE_FIELD = goalToleranceField(METRIC_UNITS)
export const GOAL_RATE_FIELD = goalRateField(METRIC_UNITS)

const SECONDARY_TARGET_SPECS: Array<{
  field: NumericFieldConfig
  goalField: Extract<
    GoalField,
    "targetBodyFatPercentage" | "targetMusclePercentage" | "targetWaistCm"
  >
  key: SecondaryTargetKey
}> = [
  {
    field: { ...NUMERIC_FIELDS.bodyFatPercentage, label: "goal.bodyFat.label" },
    goalField: "targetBodyFatPercentage",
    key: "bodyFatPercentage",
  },
  {
    field: NUMERIC_FIELDS.musclePercentage,
    goalField: "targetMusclePercentage",
    key: "musclePercentage",
  },
  {
    field: NUMERIC_FIELDS.waistCm,
    goalField: "targetWaistCm",
    key: "waistCm",
  },
]

/** The secondary targets with the waist in the account's length unit. */
export function secondaryTargets(units: Units = METRIC_UNITS) {
  return SECONDARY_TARGET_SPECS.map((target) => ({
    ...target,
    field:
      target.key === "waistCm"
        ? numericFieldConfig("waistCm", units)
        : target.field,
  }))
}

export const SECONDARY_TARGETS = secondaryTargets()

/** The kg or cm a field's typed digits stand for; null while empty. A value left as shown keeps its stored `original`, so saving another field doesn't drift it by the rounding of the shown unit. */
function storedFromDigits(
  digits: string,
  decimals: number,
  key: string,
  units: Units,
  original: number | null | undefined = null,
): number | null {
  const typed = maskedDigitsToNumber(digits, decimals)

  if (typed === null) {
    return null
  }

  return original != null && toDisplayValue(key, original, units) === typed
    ? original
    : fromDisplayValue(key, typed, units)
}

/** The digits that show a stored kg or cm value in the account's units. */
function digitsFromStored(
  value: number | null,
  decimals: number,
  key: string,
  units: Units,
): string {
  return numberToMaskedDigits(toDisplayValueOrNull(key, value, units), decimals)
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
    secondaryDigits[key] = digitsFromStored(
      goal[goalField],
      field.decimals,
      key,
      units,
    )
  }

  return {
    deadline: goal.deadline ?? "",
    paceChoice:
      goal.deadline !== null
        ? "deadline"
        : goal.weeklyRateKg !== null
          ? "rate"
          : "none",
    rateDigits: digitsFromStored(
      goal.weeklyRateKg,
      goalRateField(units).decimals,
      "weightKg",
      units,
    ),
    secondaryDigits,
    startDate: goal.startDate,
    toleranceDigits: digitsFromStored(
      goal.toleranceKg,
      goalToleranceField(units).decimals,
      "weightKg",
      units,
    ),
    type: goal.type,
    weightDigits: digitsFromStored(
      goal.targetWeightKg,
      goalWeightField(units).decimals,
      "weightKg",
      units,
    ),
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
          : digitsFromStored(
              currentWeightKg,
              goalWeightField(units).decimals,
              "weightKg",
              units,
            ),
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
    targetWeightKg: storedFromDigits(
      state.weightDigits,
      goalWeightField(units).decimals,
      "weightKg",
      units,
      saved?.targetWeightKg,
    ),
    toleranceKg: storedFromDigits(
      state.toleranceDigits,
      goalToleranceField(units).decimals,
      "weightKg",
      units,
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
      storedFromDigits(
        state.rateDigits,
        goalRateField(units).decimals,
        "weightKg",
        units,
        saved?.weeklyRateKg,
      ) ?? 0
  }

  for (const { field, goalField, key } of secondaryTargets(units)) {
    draft[goalField] = storedFromDigits(
      state.secondaryDigits[key],
      field.decimals,
      key,
      units,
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

/** For Maintain: a hint suggesting Lose or Gain when the current weight sits outside the target band. */
export function maintainBandHint(
  language: Language,
  state: GoalFormState,
  currentWeightKg: number | null,
  t: Translate,
  units: Units = METRIC_UNITS,
): string | null {
  const target = storedFromDigits(
    state.weightDigits,
    goalWeightField(units).decimals,
    "weightKg",
    units,
  )
  const tolerance = storedFromDigits(
    state.toleranceDigits,
    goalToleranceField(units).decimals,
    "weightKg",
    units,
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

  return t("goal.band.hint", {
    suggestion: t(
      target < currentWeightKg ? "goal.type.lose" : "goal.type.gain",
    ),
    unit: units.weight,
    value: formatPreciseDisplayNumber(
      language,
      toDisplayValue("weightKg", currentWeightKg, units),
    ),
  })
}

/** The current value under a goal field, like Entry's "previous:" hint; "" without one. */
export function currentValueHint(
  language: Language,
  value: number | null | undefined,
  decimals: number,
  t: Translate,
): string {
  return value == null
    ? ""
    : t("goal.current", {
        value: formatMaskedDigits(
          numberToMaskedDigits(value, decimals),
          decimals,
          getDecimalSeparator(language),
        ),
      })
}

/** The preview's left label: the start reference is today's ("Current") or the chosen day's ("On DD/MM"). */
export function startReferenceLabel(
  language: Language,
  startDate: string,
  today: string,
  t: Translate,
): string {
  return startDate === today || startDate === ""
    ? t("goal.preview.current")
    : t("goal.preview.on", { date: formatDayMonth(language, startDate) })
}

export type GoalPreview = {
  current: string
  /** The distance to the target, or Maintain's band; null until both ends are known. */
  detail: string | null
  target: string
}

/** The "Current → Target" summary at the top of the goal page, recomputed as the form changes. */
export function goalPreview(
  language: Language,
  state: GoalFormState,
  currentWeightKg: number | null,
  t: Translate,
  units: Units = METRIC_UNITS,
): GoalPreview {
  // The preview reads in the unit the user typed, so the target shows as typed.
  const target = maskedDigitsToNumber(
    state.weightDigits,
    goalWeightField(units).decimals,
  )
  const tolerance = maskedDigitsToNumber(
    state.toleranceDigits,
    goalToleranceField(units).decimals,
  )
  const current = toDisplayValueOrNull("weightKg", currentWeightKg, units)
  const format = (value: number | null) =>
    value === null ? "—" : formatFixed(language, value, 1)
  let detail: string | null = null

  if (state.type === "maintain") {
    if (target !== null && tolerance !== null && tolerance > 0) {
      detail = t("goal.preview.band", {
        from: formatFixed(language, target - tolerance, 1),
        to: formatFixed(language, target + tolerance, 1),
        unit: units.weight,
      })
    }
  } else if (target !== null && current !== null) {
    detail = t("goal.preview.distance", {
      distance: formatFixed(language, Math.abs(target - current), 1),
      unit: units.weight,
    })
  }

  return {
    current: format(current),
    detail,
    target: format(target),
  }
}

export type GoalSummaryRow = { label: string; value: string }

/** The rows of the Goal card for an active goal: type and target, then tolerance or pace, then each secondary target. */
export function goalSummaryRows(
  language: Language,
  goal: Goal,
  t: Translate,
  units: Units = METRIC_UNITS,
): GoalSummaryRow[] {
  const weight = (kg: number) =>
    formatFixed(language, toDisplayValue("weightKg", kg, units), 1)
  const rows: GoalSummaryRow[] = [
    {
      label: t("goal.type.label"),
      value: `${t(`goal.type.${goal.type}`)} · ${weight(goal.targetWeightKg)} ${units.weight}`,
    },
  ]

  if (goal.type === "maintain") {
    rows.push({
      label: t("goal.tolerance.label"),
      value: `± ${weight(goal.toleranceKg ?? 0)} ${units.weight}`,
    })
  } else {
    rows.push({
      label: t("goal.pace.rate"),
      value: formatGoalPace(language, goal, t, units),
    })
  }

  for (const { field, goalField, key } of secondaryTargets(units)) {
    const value = goal[goalField]

    if (value !== null) {
      rows.push({
        label: t(field.label),
        value: `${formatFixed(language, toDisplayValue(key, value, units), 1)} ${field.unit}`,
      })
    }
  }

  return rows
}

export function formatGoalPace(
  language: Language,
  goal: Goal,
  t: Translate,
  units: Units = METRIC_UNITS,
): string {
  if (goal.deadline !== null) {
    return t("goal.pace.until", {
      date: formatDisplayDateFromIso(language, goal.deadline),
    })
  }

  if (goal.weeklyRateKg !== null) {
    return t("goal.pace.perWeek", {
      rate: formatPreciseDisplayNumber(
        language,
        toDisplayValue("weightKg", goal.weeklyRateKg, units),
      ),
      unit: units.weight,
    })
  }

  return t("goal.pace.noDeadline")
}

/** The smallest weekly pace the domain accepts, 0.01 kg, as the account's rate field takes it. */
const MIN_WEEKLY_RATE_LB = 0.1

/**
 * The failure's params in the account's units: the domain states limits and current values in kg and cm, which the message shows with `unit`.
 */
export function goalErrorParams(
  failure: { code: string; params?: ErrorParams },
  units: Units,
): ErrorParams | undefined {
  const { params } = failure
  const weightUnit = { unit: units.weight }

  switch (failure.code) {
    case "GOAL_TARGET_WEIGHT_OUT_OF_RANGE":
      return weightLimit("weightKg", units.weight)
    case "GOAL_WEEKLY_RATE_TOO_SMALL":
      return {
        ...weightUnit,
        min: units.weight === "kg" ? Number(params?.min) : MIN_WEEKLY_RATE_LB,
      }
    case "GOAL_LOSE_TARGET_NOT_BELOW_CURRENT":
    case "GOAL_GAIN_TARGET_NOT_ABOVE_CURRENT":
      return {
        ...weightUnit,
        current: toDisplayValue("weightKg", Number(params?.current), units),
      }
    case "GOAL_SECONDARY_TARGET_OUT_OF_RANGE":
      return params?.metric === "waist"
        ? { ...params, ...lengthLimit("waistCm", units.length) }
        : params
    case "GOAL_SECONDARY_TARGET_EQUALS_CURRENT":
      return params?.metric === "waist"
        ? {
            ...params,
            current: toDisplayValue("waistCm", Number(params.current), units),
          }
        : params
    default:
      return params
  }
}
