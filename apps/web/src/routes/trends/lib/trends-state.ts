export type TrendsState = "error" | "loading" | "ready"

/** Which body the screen shows: no points yet is loading or a failed load. */
export function getTrendsState({
  hasPoints,
  isError,
}: {
  hasPoints: boolean
  isError: boolean
}): TrendsState {
  if (hasPoints) {
    return "ready"
  }

  return isError ? "error" : "loading"
}
