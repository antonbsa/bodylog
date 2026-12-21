import type { Measurement } from "../../../../../contracts/measurements"
import {
  CSV_COLUMN_LIST,
  jointOfCsvField,
  type CsvField,
  type JointCsvField,
} from "./csv-columns"

export const measurementCsvHeaders: readonly string[] = CSV_COLUMN_LIST.map(
  ({ aliases }) => aliases[0] as string,
)

export function serializeMeasurementsCsv(measurements: Measurement[]): string {
  const rows = measurements.map((measurement) =>
    CSV_COLUMN_LIST.map(({ field }) =>
      formatCsvCell(cellValue(measurement, field)),
    ),
  )

  return [
    measurementCsvHeaders.join(","),
    ...rows.map((row) => row.join(",")),
  ].join("\n")
}

function cellValue(
  measurement: Measurement,
  field: CsvField,
): boolean | number | string | null {
  const joint = jointOfCsvField(field)

  return joint
    ? (measurement.jointPain[joint] ?? null)
    : measurement[field as Exclude<CsvField, JointCsvField>]
}

function formatCsvCell(value: boolean | number | string | null): string {
  if (value === null) {
    return ""
  }

  // A set flag is written as 1 and an unset one as an empty cell.
  if (typeof value === "boolean") {
    return value ? "1" : ""
  }

  const text =
    typeof value === "string" ? neutralizeFormula(value) : String(value)

  if (!/[",\n\r]/.test(text)) {
    return text
  }

  return `"${text.replaceAll('"', '""')}"`
}

/**
 * Spreadsheets run a cell starting with `=`, `+`, `-`, `@`, tab or CR as a formula, so it gets a leading `'`.
 * A text already starting with `'` before such a character is prefixed too, so the import can strip exactly one.
 */
function neutralizeFormula(text: string): string {
  return /^'*[=+\-@\t\r]/.test(text) ? `'${text}` : text
}
