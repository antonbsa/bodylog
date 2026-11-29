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
