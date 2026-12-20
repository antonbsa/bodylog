import { describe, expect, it } from "vitest"

import type { Measurement } from "../../contracts/measurements"
import { JOINT_KEYS } from "../../domain/joints"
import { MEASUREMENT_LIMITS } from "../../domain/measurement"
import {
  CSV_COLUMN_LIST,
  isValueColumn,
  jointOfCsvField,
  type CsvField,
} from "../../apps/api/src/features/csv/csv-columns"
import { serializeMeasurementsCsv } from "../../apps/api/src/features/csv/csv-export"
import { analyzeMeasurementsCsv } from "../../apps/api/src/features/csv/csv-import"
import { renderImportFormat } from "../../apps/api/src/features/import-format/render-import-format"

const STAMP = "2026-06-01T08:00:00.000Z"

function bytes(text: string): ArrayBuffer {
  const buffer = Buffer.from(text, "utf8")

  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.length,
  ) as ArrayBuffer
}

/** A valid cell for each column, so one test covers every column the table declares. */
function sampleCell(column: (typeof CSV_COLUMN_LIST)[number]): string {
  switch (column.kind) {
    case "date":
      return "2026-06-01"
    case "flag":
      return "1"
    case "joint":
      return "3"
    case "number":
      return String(
        MEASUREMENT_LIMITS[column.field as keyof typeof MEASUREMENT_LIMITS].min,
      )
    case "text":
      return "Leg workout"
    case "timestamp":
      return STAMP
  }
}

describe("CSV column table", () => {
  it("has one column per measurement field and per joint", () => {
    const fields = CSV_COLUMN_LIST.map(({ field }) => field)

    expect(new Set(fields).size).toBe(fields.length)
    expect(fields.filter((field) => jointOfCsvField(field))).toHaveLength(
      JOINT_KEYS.length,
    )
  })

  it("exports every column with its canonical header and re-imports every value", () => {
    const sample = Object.fromEntries(
      CSV_COLUMN_LIST.map((column) => [column.field, sampleCell(column)]),
    ) as Record<CsvField, string>
    const headers = CSV_COLUMN_LIST.map(({ aliases }) => aliases[0]).join(",")
    const row = CSV_COLUMN_LIST.map(({ field }) => sample[field]).join(",")
    const analysis = analyzeMeasurementsCsv(bytes(`${headers}\n${row}`), STAMP)

    expect(analysis.invalidRows).toEqual([])
    expect(analysis.ignoredColumns).toEqual([])

    const [imported] = analysis.validRows
    // Flags and joint pain are already in the stored shape (`true`, sparse map); every other field is a plain value.
    const measurement = {
      alcohol: null,
      bodyFatPercentage: null,
      disposition: null,
      energy: null,
      jointPain: {},
      musclePercentage: null,
      notes: null,
      offProtocol: null,
      restingMetabolismKcal: null,
      sick: null,
      sleepHours: null,
      waistCm: null,
      ...imported?.fields,
      createdAt: imported?.createdAt,
      date: imported?.date,
      id: "id",
      updatedAt: imported?.updatedAt,
      weightKg: imported?.weightKg,
    } as Measurement
    const [exportHeader, exportRow] = serializeMeasurementsCsv([
      measurement,
    ]).split("\n")

    expect(exportHeader).toBe(headers)
    expect(exportRow).toBe(row)
  })

  it.each(
    CSV_COLUMN_LIST.filter(
      (column) => isValueColumn(column) && column.field !== "weightKg",
    ),
  )("counts a row holding only $field as a measurement", (column) => {
    const analysis = analyzeMeasurementsCsv(
      bytes(
        `date,weight_kg,${column.aliases[0]}\n2026-06-01,,${sampleCell(column)}`,
      ),
      STAMP,
      new Set(["2026-06-01"]),
    )

    expect(analysis.invalidRows).toEqual([])
    expect(analysis.noMeasurementCount).toBe(0)
    expect(analysis.validRows).toHaveLength(1)
  })

  it("lists every column on the import-format page", () => {
    const page = renderImportFormat()

    for (const { aliases } of CSV_COLUMN_LIST) {
      expect(page).toContain(`| \`${aliases[0]}\` |`)
    }
  })
})
