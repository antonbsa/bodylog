import type { WeeklyDashboard } from "@contracts/dashboard"

export type WeekCardState =
  | { dashboard: WeeklyDashboard; status: "ready" }
  | { message: string; status: "error" }
  | { status: "loading" }

/** Without a dashboard the card loads or failed; a failed refetch that still holds one stays ready. */
export function getWeekCardState(
  dashboard: WeeklyDashboard | null,
  error: string | null,
): WeekCardState {
  if (dashboard) {
    return { dashboard, status: "ready" }
  }

  return error === null
    ? { status: "loading" }
    : { message: error, status: "error" }
}
