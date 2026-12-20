import type { Measurement } from "../contracts/measurements"

/** Every optional measurement field, in the order screens list them; weight and the date are always shown. */
export const OPTIONAL_MEASUREMENT_FIELDS = [
  "bodyFatPercentage",
  "musclePercentage",
  "restingMetabolismKcal",
  "waistCm",
  "sleepHours",
  "disposition",
  "energy",
  "alcohol",
  "jointPain",
  "offProtocol",
  "sick",
  "notes",
] as const satisfies readonly (keyof Measurement)[]

export type OptionalMeasurementField =
  (typeof OPTIONAL_MEASUREMENT_FIELDS)[number]

/** The fields an account shows until it chooses otherwise; a field added later is left out so it starts hidden (ADR 0052). */
export const DEFAULT_MEASUREMENT_FIELDS: readonly OptionalMeasurementField[] = [
  "bodyFatPercentage",
  "musclePercentage",
  "restingMetabolismKcal",
  "waistCm",
  "sleepHours",
  "disposition",
  "notes",
]

/** Whether the value is the key of an optional measurement field. */
export function isOptionalMeasurementField(
  value: unknown,
): value is OptionalMeasurementField {
  return (
    typeof value === "string" &&
    (OPTIONAL_MEASUREMENT_FIELDS as readonly string[]).includes(value)
  )
}

/** The fields without duplicates, in canonical order. */
export function normalizeMeasurementFields(
  fields: readonly OptionalMeasurementField[],
): OptionalMeasurementField[] {
  return OPTIONAL_MEASUREMENT_FIELDS.filter((field) => fields.includes(field))
}
