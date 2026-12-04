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

/** Column width weights (fr) of the detailed view, in order; the date column keeps 36px. */
export function detailedGridColumns(weights: readonly number[]): string {
  return ["36px", ...weights.map((weight) => `minmax(0, ${weight}fr)`)].join(
    " ",
  )
}

/** Columns of the simple view: the date, one equal column per value and the note icon. */
export function simpleGridColumns(valueCount: number): string {
  return `80px repeat(${valueCount}, minmax(0, 1fr)) 18px`
}
