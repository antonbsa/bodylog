import { describe, expect, it } from "vitest"

import { translatorFor } from "../../apps/web/src/lib/language"
import { DISPLAYED_DECIMALS } from "../../domain/week-comparison"
import { WEEKLY_METRICS } from "../../apps/web/src/lib/dashboard-summary"
import {
  METRIC_CATALOG,
  jointCatalogEntry,
} from "../../apps/web/src/lib/metric-catalog"
import { DETAILED_COLUMNS } from "../../apps/web/src/routes/history/lib/history-view"
import { OVERVIEW_CATALOG_KEYS } from "../../apps/web/src/routes/home/lib/overview"
import { TREND_METRICS } from "../../apps/web/src/routes/trends/lib/trend-metrics"

describe("metric catalog", () => {
  const catalogKeys = Object.keys(METRIC_CATALOG)

  it("covers every key the four screen tables select", () => {
    const selected = [
      ...WEEKLY_METRICS.map((metric) => metric.key),
      ...TREND_METRICS.map((metric) => metric.key),
      ...DETAILED_COLUMNS.map((column) => column.key),
      ...Object.values(OVERVIEW_CATALOG_KEYS),
    ]

    for (const key of selected) {
      expect(catalogKeys).toContain(key)
    }
  })

  it("reads each metric's decimals from the domain table", () => {
    for (const [key, entry] of Object.entries(METRIC_CATALOG)) {
      expect(entry.decimals).toBe(
        DISPLAYED_DECIMALS[key as keyof typeof DISPLAYED_DECIMALS],
      )
    }
  })

  it("builds a joint entry from the joint label", () => {
    const { label, ...entry } = jointCatalogEntry("neck")

    expect(entry).toEqual({ changeUnit: "pts", decimals: 1, unit: "/5" })
    expect(label(translatorFor("pt-BR"))).toBe("Dor · Pescoço")
    expect(label(translatorFor("en"))).toBe("Pain · Neck")
  })

  it("labels each metric in the language", () => {
    expect(METRIC_CATALOG.bodyFatPercentage.label(translatorFor("en"))).toBe(
      "Body fat",
    )
    expect(METRIC_CATALOG.bodyFatPercentage.label(translatorFor("pt-BR"))).toBe(
      "Gordura",
    )
  })
})
