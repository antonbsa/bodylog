import { METRIC_CATALOG } from "@/lib/metric-catalog"
import type { HistoryWeek } from "@contracts/history"

export type HistoryView = "simple" | "detailed"

const HISTORY_VIEW_STORAGE_KEY = "bodylog-history-view"

/** The view kept on this device; anything unreadable or unknown is "simple". */
export function getHistoryView(): HistoryView {
  try {
    const stored = window.localStorage.getItem(HISTORY_VIEW_STORAGE_KEY)

    return stored === "detailed" ? "detailed" : "simple"
  } catch {
    return "simple"
  }
}

export function saveHistoryView(view: HistoryView) {
  try {
    window.localStorage.setItem(HISTORY_VIEW_STORAGE_KEY, view)
  } catch {
    // Storage can be blocked; the choice still applies for this page view.
  }
}

/** Column width weights (fr) of the detailed view, in order; the date column keeps 36px plus 14px per flag icon the account shows. */
export function detailedGridColumns(
  weights: readonly number[],
  flagCount = 0,
): string {
  return [
    `${36 + 14 * flagCount}px`,
    ...weights.map((weight) => `minmax(0, ${weight}fr)`),
  ].join(" ")
}

/** Columns of the simple view: the date, one equal column per value and a last one with 18px per marker (note, flags). */
export function simpleGridColumns(valueCount: number, markerCount = 1): string {
  return `80px repeat(${valueCount}, minmax(0, 1fr)) ${18 * markerCount}px`
}

type Averages = HistoryWeek["summary"]["averages"]
export type DetailedValues = Pick<
  Averages,
  | "bodyFatPercentage"
  | "disposition"
  | "musclePercentage"
  | "restingMetabolismKcal"
  | "sleepHours"
  | "waistCm"
  | "weightKg"
>

/** What a detailed column keeps of its own: the short heading, grid width, and the unit or day decimals when they differ from the catalog's. */
const DETAILED_SPECS: Array<{
  dayDecimals?: number
  /** Relative width (fr) of the column in the detailed grid. */
  gridWeight: number
  key: keyof DetailedValues
  label?: string
  unit?: string
}> = [
  { gridWeight: 1, key: "weightKg" },
  { gridWeight: 1, key: "bodyFatPercentage", label: "Gord." },
  { gridWeight: 1.05, key: "musclePercentage", label: "Músc." },
  { gridWeight: 1.1, key: "waistCm", label: "Cint." },
  { gridWeight: 1.3, key: "restingMetabolismKcal", label: "Metab." },
  { gridWeight: 0.9, key: "sleepHours" },
  {
    dayDecimals: 0,
    gridWeight: 1,
    key: "disposition",
    label: "Disp.",
    unit: "1–5",
  },
]

/** Detailed view columns: heading, unit shown under it, and decimals for a day and for a week average. */
export const DETAILED_COLUMNS = DETAILED_SPECS.map((spec) => {
  const entry = METRIC_CATALOG[spec.key]

  return {
    averageDecimals: entry.decimals,
    dayDecimals: spec.dayDecimals ?? entry.decimals,
    gridWeight: spec.gridWeight,
    key: spec.key,
    label: spec.label ?? entry.label,
    unit: spec.unit ?? entry.unit,
  }
})
