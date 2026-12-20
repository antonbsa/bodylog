import type { Language } from "@contracts/auth"
import type { Goal } from "@contracts/goals"
import type { Translate } from "@/lib/language"
import { formatDisplayDateFromIso } from "@/lib/date-format"
import { formatFixed, formatPreciseDisplayNumber } from "@/lib/number-format"
import { secondaryTargets } from "@/lib/goal-fields"
import { METRIC_UNITS, toDisplayValue, type Units } from "@/lib/units"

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
        label: t(field.input.label),
        value: `${formatFixed(language, toDisplayValue(key, value, units), 1)} ${field.input.unit}`,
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
