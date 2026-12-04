import type { Measurement } from "../../../../../types/measurements"

export const measurementCsvHeaders = [
  "date",
  "weight_kg",
  "body_fat_percentage",
  "muscle_percentage",
  "resting_metabolism_kcal",
  "waist_cm",
  "sleep_hours",
  "disposition",
  "energy",
  "joint_pain",
  "alcohol",
  "off_protocol",
  "sick",
  "notes",
  "created_at",
  "updated_at",
] as const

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
      measurement.jointPain,
      measurement.alcohol,
      measurement.offProtocol,
      measurement.sick,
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
