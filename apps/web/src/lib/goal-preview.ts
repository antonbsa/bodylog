import type { Language } from "@contracts/auth"
import type { Translate } from "@domain/messages"
import { formatDayMonth } from "@/lib/date-format"
import { formatFixed, formatPreciseDisplayNumber } from "@/lib/number-format"
import { maskedDigitsToNumber } from "@/lib/numeric-mask"
import { goalField } from "@/lib/goal-fields"
import type { GoalFormState } from "@/lib/goal-draft"
import { numericField, type NumericField } from "@/lib/numeric-field"
import {
  METRIC_UNITS,
  toDisplayValue,
  toDisplayValueOrNull,
  type Units,
} from "@/lib/units"

/** For Maintain: a hint suggesting Lose or Gain when the current weight sits outside the target band. */
export function maintainBandHint(
  language: Language,
  state: GoalFormState,
  currentWeightKg: number | null,
  t: Translate,
  units: Units = METRIC_UNITS,
): string | null {
  const target = goalField("weightKg", units).stored(state.weightDigits, null)
  const tolerance = goalField("toleranceKg", units).stored(
    state.toleranceDigits,
    null,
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
  field: NumericField,
  stored: number | null | undefined,
  t: Translate,
): string {
  const value = field.format(stored, language)

  return value === "" ? "" : t("goal.current", { value })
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
    numericField("weightKg", units).input.decimals,
  )
  const tolerance = maskedDigitsToNumber(
    state.toleranceDigits,
    numericField("toleranceKg", units).input.decimals,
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
