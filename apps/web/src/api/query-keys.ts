import type { QueryClient } from "@tanstack/react-query"

// Every measurement query shares the "measurements" prefix so one invalidation covers lists and by-date lookups.
export const queryKeys = {
  apiTokens: ["api-tokens"] as const,
  dashboard: ["dashboard"] as const,
  goal: ["goal"] as const,
  // Under the goal key so invalidating the goal also refreshes it.
  goalAtStart: (startDate: string) => ["goal", "at-start", startDate] as const,
  goalHistory: ["goal", "history"] as const,
  historyWeeks: ["measurements", "history-weeks"] as const,
  measurementByDate: (date: string) =>
    ["measurements", "by-date", date] as const,
  measurements: ["measurements"] as const,
  // Keyed by the first day of the month, so the key never depends on time zones.
  measurementsOfMonth: (monthStart: string) =>
    ["measurements", "month", monthStart] as const,
  // No date in the key: a cold open the next day, offline, must still find what yesterday stored.
  sevenDays: ["measurements", "seven-days"] as const,
  trends: ["measurements", "trends"] as const,
  previousMeasurement: (date: string) =>
    ["measurements", "previous", date] as const,
  water: ["water"] as const,
  waterContainers: ["water", "containers"] as const,
  // Dated, so a cold open after midnight never shows yesterday's total; invalidate by the bare prefix.
  waterToday: (date: string) => ["water", "today", date] as const,
  waterTodayPrefix: ["water", "today"] as const,
  // Loaded once by the session query with the time-zone sync; profile updates replace it and logout sets it to null.
  sessionUser: ["session-user"] as const,
}

/** Refreshes everything derived from stored measurements after a write. */
export function invalidateMeasurementData(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.measurements }),
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
  ])
}

/** Signs the cache out: the session query goes to null and everything else is dropped. */
export function resetSessionCache(queryClient: QueryClient) {
  // Null goes into the observed query so the gate re-renders; clear() would destroy it and leave the gate stale.
  queryClient.setQueryData(queryKeys.sessionUser, null)
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== queryKeys.sessionUser[0],
  })
  queryClient.getMutationCache().clear()
}

// The only keys written to the device (ADR 0063): what the signed-in screens read. Goal history stays online-only.
const PERSISTED_MEASUREMENT_KEYS = new Set([
  "seven-days",
  "history-weeks",
  "trends",
  "by-date",
  "previous",
  "month",
])

/** Whether a query's data is kept on the device for the next cold open. */
export function isPersistedQueryKey(queryKey: readonly unknown[]): boolean {
  const [root, second] = queryKey

  if (root === queryKeys.measurements[0]) {
    return typeof second === "string" && PERSISTED_MEASUREMENT_KEYS.has(second)
  }

  if (root === queryKeys.water[0]) {
    return (
      second === queryKeys.waterContainers[1] ||
      second === queryKeys.waterTodayPrefix[1]
    )
  }

  if (root === queryKeys.goal[0]) {
    return second === undefined || second === "at-start"
  }

  return (
    root === queryKeys.apiTokens[0] ||
    root === queryKeys.dashboard[0] ||
    root === queryKeys.sessionUser[0]
  )
}
