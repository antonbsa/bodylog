import { describe, expect, it } from "vitest"

import type { Measurement } from "../../contracts/measurements"
import { serializeMeasurementsCsv } from "../../apps/api/src/features/csv/csv-export"
import { analyzeMeasurementsCsv } from "../../apps/api/src/features/csv/csv-import"

const STAMP = "2026-06-01T08:00:00.000Z"

function bytes(text: string): ArrayBuffer {
  const buffer = Buffer.from(text, "utf8")

  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.length,
  ) as ArrayBuffer
}

function measurementWithNotes(notes: string): Measurement {
  return {
    alcohol: null,
    bodyFatPercentage: null,
    createdAt: STAMP,
    date: "2026-06-01",
    disposition: null,
    energy: null,
    id: "id",
    jointPain: {},
    musclePercentage: null,
    notes,
    offProtocol: null,
    restingMetabolismKcal: null,
    sick: null,
    sleepHours: null,
    updatedAt: STAMP,
    waistCm: null,
    weightKg: 80,
  }
}

function exportedRow(notes: string): string {
  return serializeMeasurementsCsv([measurementWithNotes(notes)])
}

function importedNotes(csv: string): string | null | undefined {
  const analysis = analyzeMeasurementsCsv(bytes(csv), STAMP)

  expect(analysis.invalidRows).toEqual([])

  return analysis.validRows[0]?.fields.notes
}

describe("spreadsheet formula neutralization", () => {
  it.each([
    ["=1+1", ",'=1+1,"],
    ["+1", ",'+1,"],
    ["-1", ",'-1,"],
    ["@SUM(A1)", ",'@SUM(A1),"],
    ["\tx", ",'\tx,"],
    ["\rx", ',"\'\rx",'],
  ])("exports a note starting with %j as literal text", (notes, cell) => {
    expect(exportedRow(notes)).toContain(cell)
  })

  it("leaves ordinary notes untouched", () => {
    expect(exportedRow("slept badly")).toContain(",slept badly,")
    expect(exportedRow("a=b")).toContain(",a=b,")
  })

  it("does not touch negative numbers", () => {
    const row = serializeMeasurementsCsv([
      { ...measurementWithNotes("x"), waistCm: -1 },
    ])

    expect(row).toContain(",-1,")
  })

  it.each([
    '=HYPERLINK("http://x","y")',
    "+1",
    "-1",
    "@SUM(A1)",
    "'=1",
    "''@x",
    "'plain",
  ])("keeps the note %j unchanged through export and import", (notes) => {
    expect(importedNotes(exportedRow(notes))).toBe(notes)
  })
})
