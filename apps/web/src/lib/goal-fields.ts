import type { GoalField } from "@domain/goal"
import type { MessageKey } from "@domain/messages"
import { numericField, type FieldKey } from "@/lib/numeric-field"
import { METRIC_UNITS, type Units } from "@/lib/units"

export type SecondaryTargetKey =
  | "bodyFatPercentage"
  | "musclePercentage"
  | "waistCm"

/** Goal's own label where it differs from the catalog's, as the screen shows it. */
const GOAL_LABELS: Partial<Record<FieldKey, MessageKey>> = {
  bodyFatPercentage: "goal.bodyFat.label",
  weightKg: "goal.weight.target",
}

/** A numeric field as Goal renders it: the shared field with Goal's label. */
export function goalField(key: FieldKey, units: Units) {
  const field = numericField(key, units)
  const label = GOAL_LABELS[key]

  return label ? { ...field, input: { ...field.input, label } } : field
}

const SECONDARY_TARGET_SPECS: Array<{
  goalField: Extract<
    GoalField,
    "targetBodyFatPercentage" | "targetMusclePercentage" | "targetWaistCm"
  >
  key: SecondaryTargetKey
}> = [
  { goalField: "targetBodyFatPercentage", key: "bodyFatPercentage" },
  { goalField: "targetMusclePercentage", key: "musclePercentage" },
  { goalField: "targetWaistCm", key: "waistCm" },
]

/** The secondary targets with their field in the account's units. */
export function secondaryTargets(units: Units = METRIC_UNITS) {
  return SECONDARY_TARGET_SPECS.map((target) => ({
    ...target,
    field: goalField(target.key, units),
  }))
}
