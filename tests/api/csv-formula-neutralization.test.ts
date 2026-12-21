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

function exportedNotesCell(notes: string): string {
  const csv = serializeMeasurementsCsv([measurementWithNotes(notes)])
  const header = csv.split("\n")[0] as string
  const notesIndex = header.split(",").indexOf("notes")

  // Notes sit before the two timestamp columns, which never hold a comma.
  return csv
    .slice(header.length + 1)
    .split(",")
    .slice(notesIndex)[0] as string
}

function importedNotes(csv: string): string | null | undefined {
  const analysis = analyzeMeasurementsCsv(bytes(csv), STAMP)

  expect(analysis.invalidRows).toEqual([])

  return analysis.validRows[0]?.fields.notes
}

describe("spreadsheet formula neutralization", () => {
  it.each(["=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx"])(
    "exports a note starting with %j as literal text",
    (notes) => {
      const cell = exportedNotesCell(notes).replace(/^"/, "")

      expect(cell.startsWith("'")).toBe(true)
    },
  )

  it("leaves ordinary notes untouched", () => {
    expect(exportedNotesCell("slept badly")).toBe("slept badly")
    expect(exportedNotesCell("a=b")).toBe("a=b")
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
    const csv = serializeMeasurementsCsv([measurementWithNotes(notes)])

    expect(importedNotes(csv)).toBe(notes)
  })
})
