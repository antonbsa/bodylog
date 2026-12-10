import { JOINT_KEYS } from "../../../../../domain/joints"
import type { Measurement } from "../../../../../contracts/measurements"
import { jointCsvHeader } from "./csv-columns"

export const measurementCsvHeaders: readonly string[] = [
  "date",
  "weight_kg",
  "body_fat_percentage",
  "muscle_percentage",
  "resting_metabolism_kcal",
  "waist_cm",
  "sleep_hours",
  "disposition",
  "energy",
  "alcohol",
  "off_protocol",
  "sick",
  ...JOINT_KEYS.map(jointCsvHeader),
  "notes",
  "created_at",
  "updated_at",
]

export function serializeMeasurementsCsv(measurements: Measurement[]): string {
  const rows = measurements.map((measurement) =>
    [
      measurement.date,
      measurement.weightKg,
      measurement.bodyFatPercentage,
      measurement.musclePercentage,
      measurement.restingMetabolismKcal,
      measurement.waistCm,
      measurement.sleepHours,
      measurement.disposition,
      measurement.energy,
      measurement.alcohol,
      measurement.offProtocol,
      measurement.sick,
      ...JOINT_KEYS.map((joint) => measurement.jointPain[joint] ?? null),
      measurement.notes,
      measurement.createdAt,
      measurement.updatedAt,
    ].map(formatCsvCell),
  )

  return [
    measurementCsvHeaders.join(","),
    ...rows.map((row) => row.join(",")),
  ].join("\n")
}

function formatCsvCell(value: boolean | number | string | null): string {
  if (value === null) {
    return ""
  }

  // A set flag is written as 1 and an unset one as an empty cell.
  if (typeof value === "boolean") {
    return value ? "1" : ""
  }

  const text = String(value)

  if (!/[",\n\r]/.test(text)) {
    return text
  }

  return `"${text.replaceAll('"', '""')}"`
}
