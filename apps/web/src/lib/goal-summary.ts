import type { Language } from "@contracts/auth"
import type { Goal } from "@contracts/goals"
import type { Translate } from "@domain/messages"
import { formatFixed } from "@/lib/number-format"
import { METRIC_UNITS, toDisplayValue, type Units } from "@/lib/units"

/** An active goal in one line, such as "Lose · 72.0 kg". */
export function goalTargetSummary(
  language: Language,
  goal: Goal,
  t: Translate,
  units: Units = METRIC_UNITS,
): string {
  const target = toDisplayValue("weightKg", goal.targetWeightKg, units)

  return `${t(`goal.type.${goal.type}`)} · ${formatFixed(language, target, 1)} ${units.weight}`
}
