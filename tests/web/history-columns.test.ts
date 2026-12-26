import { describe, expect, it } from "vitest"

import {
  getHistoryLayout,
  getTableColumns,
} from "../../apps/web/src/routes/history/lib/history-columns"
import { METRIC_UNITS } from "../../apps/web/src/lib/units"

const keys = (layout: ReturnType<typeof getHistoryLayout>) =>
  layout.columns.map((column) => column.key)

describe("getHistoryLayout", () => {
  it("lists the date, the shown values and the markers in the simple view", () => {
    const layout = getHistoryLayout(
      "simple",
      ["bodyFatPercentage", "notes"],
      METRIC_UNITS,
    )

    expect(keys(layout)).toEqual([
      "date",
      "weightKg",
      "bodyFatPercentage",
      "markers",
    ])
    expect(layout.style.gridTemplateColumns).toBe(
      "80px repeat(2, minmax(0, 1fr)) 18px",
    )
    expect(layout.view).toBe("simple")
  })

  it("keeps one 18px marker slot per shown marker", () => {
    const layout = getHistoryLayout(
      "simple",
      ["notes", "offProtocol", "sick"],
      METRIC_UNITS,
    )

    expect(layout.style.gridTemplateColumns).toBe(
      "80px repeat(1, minmax(0, 1fr)) 54px",
    )
  })

  it("lists the date and every shown detailed value, bolding only the first", () => {
    const layout = getHistoryLayout(
      "detailed",
      ["bodyFatPercentage"],
      METRIC_UNITS,
    )
    const values = layout.columns.filter((column) => column.type === "value")

    expect(keys(layout)[0]).toBe("date")
    expect(keys(layout)).toContain("bodyFatPercentage")
    expect(keys(layout)).not.toContain("markers")
    expect(values.map((column) => column.boldDay)).toEqual(
      values.map((_, index) => index === 0),
    )
  })

  it("widens the detailed date column per shown flag", () => {
    const layout = getHistoryLayout(
      "detailed",
      ["sick", "offProtocol"],
      METRIC_UNITS,
    )

    expect(layout.style.gridTemplateColumns.startsWith("64px ")).toBe(true)
  })

  it("uses the account weight unit in both views", () => {
    const units = { ...METRIC_UNITS, weight: "lb" as const }
    const weight = (view: "simple" | "detailed") =>
      getHistoryLayout(view, [], units).columns.find(
        (column) => column.key === "weightKg",
      )

    expect(weight("simple")).toMatchObject({ unit: "lb" })
    expect(weight("detailed")).toMatchObject({ unit: "lb" })
  })
})

describe("getTableColumns", () => {
  it("lists the shown metrics of the detailed view, without date or notes", () => {
    const enabled = ["sleepHours", "waistCm", "notes"] as const

    expect(
      getTableColumns(enabled, METRIC_UNITS).map((column) => column.key),
    ).toEqual(["weightKg", "waistCm", "sleepHours"])
  })

  it("keeps the detailed decimals and uses the account's units", () => {
    const columns = getTableColumns(["disposition", "waistCm"], {
      length: "in",
      weight: "lb",
    })

    expect(columns).toMatchObject([
      { key: "weightKg", unit: "lb" },
      { key: "waistCm", unit: "in" },
      { averageDecimals: 1, dayDecimals: 0, key: "disposition", unit: "1–5" },
    ])
  })
})
