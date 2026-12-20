export type TrendsState = "error" | "loading" | "not-enough" | "ready"

/** Which body the screen shows: no points yet is loading or a failed load; otherwise enough points in the window or not. */
export function getTrendsState({
  hasEnough,
  hasPoints,
  isError,
}: {
  hasEnough: boolean
  hasPoints: boolean
  isError: boolean
}): TrendsState {
  if (!hasPoints) {
    return isError ? "error" : "loading"
  }

  return hasEnough ? "ready" : "not-enough"
}
