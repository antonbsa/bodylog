import { describe, expect, it } from "vitest"

import type { OutboxEntry } from "../../apps/web/src/lib/outbox"
import {
  hasPendingChangeIn,
  overlayHistoryWeeks,
  overlayLookup,
  overlayRecentRecords,
  overlayTrendPoints,
} from "../../apps/web/src/lib/outbox-overlay"
import type { HistoryWeek } from "../../contracts/history"
import type { ListedMeasurement } from "../../contracts/measurements"
import type { TrendPoint } from "../../contracts/trends"

const entry = (overrides: Partial<OutboxEntry>): OutboxEntry => ({
  baseUpdatedAt: null,
  date: "2026-06-10",
  input: { weightKg: 79 },
  op: "put",
  status: "pending",
  userId: "u1",
  ...overrides,
})

const record = (date: string, weightKg: number): ListedMeasurement =>
  ({
    date,
    derived: { bmi: null, bodyFatKg: null, muscleKg: null },
    id: `m-${date}`,
    jointPain: {},
    updatedAt: "t1",
    weightKg,
  }) as unknown as ListedMeasurement

function week(weekStartDate: string, weekEndDate: string, dates: string[]) {
  return {
    measurements: dates.map((date) => record(date, 80)),
    summary: {
      averages: { weightKg: 80 },
      measurementCount: dates.length,
      weekEndDate,
      weekStartDate,
    },
  } as unknown as HistoryWeek
}

describe("overlayLookup", () => {
  const lookup = { heightCm: 180, item: record("2026-06-10", 80) }

  it("shows a queued save's values, with the server's record id", () => {
    const result = overlayLookup(entry({ id: "m-2026-06-10" }), lookup, 180)

    expect(result?.item).toMatchObject({ id: "m-2026-06-10", weightKg: 79 })
  })

  it("shows a record with no server counterpart under a local id", () => {
    const result = overlayLookup(entry({}), null, 175)

    expect(result).toMatchObject({
      heightCm: 175,
      item: { id: "pending:2026-06-10", weightKg: 79 },
    })
  })

  it("shows no record for a queued delete, and the record again once the delete failed", () => {
    expect(overlayLookup(entry({ op: "delete" }), lookup, 180)).toBeNull()
    expect(
      overlayLookup(entry({ op: "delete", status: "failed" }), lookup, 180),
    ).toBe(lookup)
  })

  it("passes the lookup through without an entry", () => {
    expect(overlayLookup(undefined, lookup, 180)).toBe(lookup)
  })
})

describe("overlayRecentRecords", () => {
  const records = [record("2026-06-09", 80), record("2026-06-08", 81)]

  it("puts a queued save in place of its date's record", () => {
    const result = overlayRecentRecords(
      records,
      [entry({ date: "2026-06-09" })],
      "2026-06-10",
      180,
      7,
    )

    expect(result.map((item) => [item.date, item.weightKg])).toEqual([
      ["2026-06-09", 79],
      ["2026-06-08", 81],
    ])
  })

  it("adds a new date newest first and keeps the list within its limit", () => {
    const result = overlayRecentRecords(
      records,
      [entry({ date: "2026-06-10" })],
      "2026-06-10",
      180,
      2,
    )

    expect(result.map((item) => item.date)).toEqual([
      "2026-06-10",
      "2026-06-09",
    ])
  })

  it("ignores queued deletes and failed saves", () => {
    const result = overlayRecentRecords(
      records,
      [
        entry({ date: "2026-06-09", op: "delete" }),
        entry({ date: "2026-06-08", status: "failed" }),
      ],
      "2026-06-10",
      180,
      7,
    )

    expect(result).toBe(records)
  })
})

describe("overlayHistoryWeeks", () => {
  const weeks = [week("2026-06-08", "2026-06-14", ["2026-06-09"])]

  it("marks a queued save on its row and flags its week, keeping the server's averages", () => {
    const [result] = overlayHistoryWeeks(
      weeks,
      [entry({ date: "2026-06-10" })],
      "2026-06-10",
      180,
    )

    expect(result.hasPendingChange).toBe(true)
    expect(result.summary.averages).toEqual({ weightKg: 80 })
    expect(
      result.measurements.map((item) => [item.date, item.pending]),
    ).toEqual([
      ["2026-06-10", "save"],
      ["2026-06-09", undefined],
    ])
  })

  it("keeps a queued delete's row visible with a delete mark", () => {
    const [result] = overlayHistoryWeeks(
      weeks,
      [entry({ date: "2026-06-09", op: "delete" })],
      "2026-06-10",
      180,
    )

    expect(result.measurements).toHaveLength(1)
    expect(result.measurements[0].pending).toBe("delete")
  })

  it("marks a failed change without calling its week pending", () => {
    const [result] = overlayHistoryWeeks(
      weeks,
      [entry({ date: "2026-06-09", status: "failed" })],
      "2026-06-10",
      180,
    )

    expect(result.hasPendingChange).toBe(false)
    expect(result.measurements[0]).toMatchObject({
      pending: "failed",
      weightKg: 79,
    })
  })

  it("adds a week the server has no record in yet, but not one older than the loaded range", () => {
    const result = overlayHistoryWeeks(
      weeks,
      [entry({ date: "2026-06-16" }), entry({ date: "2026-05-01" })],
      "2026-06-16",
      180,
    )

    expect(result.map((item) => item.summary.weekStartDate)).toEqual([
      "2026-06-15",
      "2026-06-08",
    ])
    expect(result[0].summary.isCurrentWeek).toBe(true)
  })
})

describe("hasPendingChangeIn", () => {
  it("counts only pending changes inside the week", () => {
    const entries = [
      entry({ date: "2026-06-10" }),
      entry({ date: "2026-06-02", status: "failed" }),
    ]

    expect(hasPendingChangeIn(entries, "2026-06-08", "2026-06-14")).toBe(true)
    expect(hasPendingChangeIn(entries, "2026-06-01", "2026-06-07")).toBe(false)
  })
})

describe("overlayTrendPoints", () => {
  const point = (date: string, weightKg: number) =>
    ({ date, jointPain: {}, weightKg }) as unknown as TrendPoint

  it("flags a queued save's point and keeps the points in date order", () => {
    const result = overlayTrendPoints(
      [point("2026-06-08", 80), point("2026-06-12", 81)],
      [entry({ date: "2026-06-10" })],
      180,
    )

    expect(result.map((item) => [item.date, item.pending])).toEqual([
      ["2026-06-08", undefined],
      ["2026-06-10", true],
      ["2026-06-12", undefined],
    ])
  })

  it("carries a queued save's flags, alcohol and joint pain", () => {
    const [queued] = overlayTrendPoints(
      [],
      [
        entry({
          date: "2026-06-10",
          input: {
            alcohol: 2,
            jointPain: { neck: 3 },
            offProtocol: true,
            sick: true,
            weightKg: 80,
          },
        }),
      ],
      180,
    )

    expect(queued).toMatchObject({
      alcohol: 2,
      jointPain: { neck: 3 },
      offProtocol: true,
      pending: true,
      sick: true,
    })
  })

  it("returns the points untouched without queued saves", () => {
    const points = [point("2026-06-08", 80)]

    expect(overlayTrendPoints(points, [entry({ op: "delete" })], 180)).toBe(
      points,
    )
  })
})
