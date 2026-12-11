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
  sevenDays: (today: string) => ["measurements", "seven-days", today] as const,
  trends: ["measurements", "trends"] as const,
  previousMeasurement: (date: string) =>
    ["measurements", "previous", date] as const,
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
