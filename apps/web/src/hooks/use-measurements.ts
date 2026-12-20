import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query"
import { useLanguage } from "@/hooks/use-language"
import { useCallback, useEffect, useMemo } from "react"

import { formatApiErrorMessage } from "@/lib/error-text"
import { getWeeklyDashboard } from "@/api/dashboard"
import { getHistoryWeeks } from "@/api/history"
import {
  deleteMeasurement,
  exportMeasurementsCsv,
  getMeasurementByDate,
  importMeasurementsCsv,
  listMeasurements,
  previewMeasurementsCsv,
  saveMeasurementByDate,
} from "@/api/measurements"
import { isNetworkError } from "@/api/client"
import { useOutboxEntries, useOutboxEntry } from "@/hooks/use-outbox"
import { useSessionUser } from "@/hooks/use-session-user"
import {
  overlayLookup,
  overlayRecentRecords,
  overlayTrendPoints,
} from "@/lib/outbox-overlay"
import { queueDelete, queueSave, shouldQueueWrite } from "@/api/outbox-store"
import { invalidateMeasurementData, queryKeys } from "@/api/query-keys"
import { getTrends } from "@/api/trends"
import {
  getMonthRange,
  getTodayIsoDate,
  isPastOrTodayIsoDate,
  parseIsoDate,
} from "@/lib/date-format"
import { addDays } from "@domain/date"
import type { HistoryWeeksPage } from "@contracts/history"
import type { TrendsResponse } from "@contracts/trends"
import type {
  ListedMeasurement,
  Measurement,
  MeasurementInput,
} from "@contracts/measurements"

// The list endpoint caps `limit` at 100, which covers any month.
const MONTH_LIMIT = 100

/** Query for the set of ISO dates with a record in the month starting at `monthStart` ("YYYY-MM-01"). */
export function recordedDaysQuery(monthStart: string) {
  return {
    queryFn: async () => {
      const { from, to } = getMonthRange(parseIsoDate(monthStart))
      const items = await listMeasurements({ from, limit: MONTH_LIMIT, to })

      // An array, not a Set: the query is stored on the device as JSON.
      return items.map((item) => item.date)
    },
    queryKey: queryKeys.measurementsOfMonth(monthStart),
  }
}

/** Days with a record in the given month; empty while loading, when the lookup fails or when disabled. */
export function useRecordedDays(
  monthStart: string,
  enabled = true,
): ReadonlySet<string> {
  const { data } = useQuery({ ...recordedDaysQuery(monthStart), enabled })

  return useMemo(() => (data ? new Set(data) : EMPTY_SET), [data])
}

const EMPTY_SET: ReadonlySet<string> = new Set()

const NO_PREVIOUS: ListedMeasurement[] = []

export type RegistrationData = {
  date: string
  /** The user's height, sent only with an existing record (edit mode); null while unset. */
  heightCm: number | null
  measurement: Measurement | null
  /** True when offline with nothing cached for the date: the form opens blank, though a record may exist on the server. */
  mayAlreadyExist: boolean
  /** Latest record before `date`, used only for the "anterior" hints. */
  previous: ListedMeasurement | null
}

// Keeps prefetched neighbours from being refetched on every effect run.
const PREFETCH_STALE_MS = 60_000

export function lookupQuery(date: string) {
  return {
    queryFn: () => getMeasurementByDate(date),
    queryKey: queryKeys.measurementByDate(date),
  }
}

export function previousQuery(date: string) {
  return {
    queryFn: () => listMeasurements({ limit: 1, to: addDays(date, -1) }),
    queryKey: queryKeys.previousMeasurement(date),
  }
}

/**
 * Looks up the record for `date` and the one before it, and prefetches the
 * adjacent days so the date arrows are instant. `data` and `error` are null
 * while `date` has nothing cached, so the screen never shows another date's values.
 */
export function useRegistrationData(date: string): {
  data: RegistrationData | null
  error: string | null
  reload: () => void
} {
  const queryClient = useQueryClient()
  const { language } = useLanguage()
  const lookup = useQuery(lookupQuery(date))
  const previous = useQuery(previousQuery(date))
  const entry = useOutboxEntry(date)
  const sessionHeightCm = useSessionUser().data?.heightCm ?? null
  // Offline with nothing cached the form opens blank instead of failing; a record may exist, which the sync catches as a conflict.
  const isOfflineUncached =
    lookup.data === undefined && lookup.isError && isNetworkError(lookup.error)
  const lookupData = isOfflineUncached ? null : lookup.data
  // The hint is optional, so a failed lookup must not block the form.
  const previousItems =
    previous.data ?? (previous.isError ? NO_PREVIOUS : undefined)

  // Stable while the query data is unchanged: the screen resets the form when this reference changes.
  const data = useMemo<RegistrationData | null>(() => {
    if (lookupData === undefined || previousItems === undefined) {
      return null
    }

    const shown = overlayLookup(entry, lookupData, sessionHeightCm)

    return {
      date,
      heightCm: shown?.heightCm ?? null,
      mayAlreadyExist: isOfflineUncached,
      measurement: shown?.item ?? null,
      previous: previousItems[0] ?? null,
    }
  }, [
    date,
    entry,
    isOfflineUncached,
    lookupData,
    previousItems,
    sessionHeightCm,
  ])

  const refetchLookup = lookup.refetch

  // Back online, a form that opened blank for lack of a cache looks the record up.
  useEffect(() => {
    if (!isOfflineUncached) {
      return
    }

    const retry = () => {
      refetchLookup()
    }

    window.addEventListener("online", retry)

    return () => window.removeEventListener("online", retry)
  }, [isOfflineUncached, refetchLookup])
  const isReady = data !== null

  useEffect(() => {
    if (!isReady) {
      return
    }

    const neighbours = [addDays(date, -1), addDays(date, 1)].filter(
      (neighbour) => isPastOrTodayIsoDate(neighbour),
    )

    for (const neighbour of neighbours) {
      queryClient.prefetchQuery({
        ...lookupQuery(neighbour),
        staleTime: PREFETCH_STALE_MS,
      })
      queryClient.prefetchQuery({
        ...previousQuery(neighbour),
        staleTime: PREFETCH_STALE_MS,
      })
    }

    // So the calendar sheet opens with its marks already loaded.
    queryClient.prefetchQuery({
      ...recordedDaysQuery(getMonthRange(parseIsoDate(date)).from),
      staleTime: PREFETCH_STALE_MS,
    })
  }, [date, isReady, queryClient])

  function reload() {
    lookup.refetch()
    previous.refetch()
  }

  return {
    data,
    error:
      lookupData === undefined && lookup.isError
        ? formatApiErrorMessage(language, lookup.error)
        : null,
    reload,
  }
}

/** One record per date, so the last 7 records up to `today` hold every record of the 7-day window; an empty list means the account has no record at all. */
export function useSevenDayRecords(today: string) {
  const entries = useOutboxEntries()
  const heightCm = useSessionUser().data?.heightCm ?? null
  // Queued saves are part of the window; a new function identity is what makes the query reselect.
  const select = useCallback(
    (records: ListedMeasurement[]) =>
      overlayRecentRecords(records, entries, today, heightCm, 7),
    [entries, heightCm, today],
  )

  return useQuery({
    queryFn: () => listMeasurements({ limit: 7, to: today }),
    queryKey: queryKeys.sevenDays(today),
    select,
  })
}

export function useWeeklyDashboardQuery() {
  return useQuery({
    queryFn: getWeeklyDashboard,
    queryKey: queryKeys.dashboard,
  })
}

export function useHistoryWeeksQuery() {
  return useInfiniteQuery<
    HistoryWeeksPage,
    Error,
    InfiniteData<HistoryWeeksPage, string | undefined>,
    typeof queryKeys.historyWeeks,
    string | undefined
  >({
    getNextPageParam: (lastPage) => lastPage.nextBefore ?? undefined,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => getHistoryWeeks(pageParam),
    queryKey: queryKeys.historyWeeks,
  })
}

export function useTrends() {
  const entries = useOutboxEntries()
  const heightCm = useSessionUser().data?.heightCm ?? null
  const select = useCallback(
    (response: TrendsResponse) => ({
      points: overlayTrendPoints(response.points, entries, heightCm),
    }),
    [entries, heightCm],
  )

  return useQuery({ queryFn: getTrends, queryKey: queryKeys.trends, select })
}

/** Awaits fresh data for what Home reads, so it never mounts on pre-write cache; failed refetches don't throw. */
async function refreshHomeData(queryClient: QueryClient) {
  const today = getTodayIsoDate()

  // Invalidation refetches only active queries; Home's queries are inactive while Entry is open.
  await Promise.all([
    invalidateMeasurementData(queryClient),
    ...[queryKeys.dashboard, queryKeys.sevenDays(today)].map((queryKey) =>
      queryClient.refetchQueries({ exact: true, queryKey, type: "inactive" }),
    ),
  ])
}

/** How a write ended: sent to the server, or kept in the outbox to sync later. */
export type WriteResult = "queued" | "sent"

/** Saves the record of a date, or queues it when offline; a direct write stays pending until Home's data is fresh. */
export function useSaveMeasurement() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      date,
      input,
    }: {
      date: string
      input: MeasurementInput
    }): Promise<WriteResult> => {
      if (shouldQueueWrite(date)) {
        await queueSave(queryClient, date, input)

        return "queued"
      }

      try {
        await saveMeasurementByDate(date, input)
      } catch (error) {
        // The connection dropped under a device that still reported online.
        if (!isNetworkError(error)) {
          throw error
        }

        await queueSave(queryClient, date, input)

        return "queued"
      }

      await refreshHomeData(queryClient)

      return "sent"
    },
  })
}

/** Deletes a record, or queues the delete when offline; a direct delete stays pending until Home's data is fresh. */
export function useDeleteMeasurement() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      date,
      id,
    }: {
      date: string
      id: string
    }): Promise<WriteResult> => {
      if (shouldQueueWrite(date)) {
        await queueDelete(queryClient, date)

        return "queued"
      }

      try {
        await deleteMeasurement(id)
      } catch (error) {
        if (!isNetworkError(error)) {
          throw error
        }

        await queueDelete(queryClient, date)

        return "queued"
      }

      await refreshHomeData(queryClient)

      return "sent"
    },
  })
}

/** Validates a CSV on the server without writing anything. */
export function usePreviewMeasurementsCsv() {
  return useMutation({ mutationFn: previewMeasurementsCsv })
}

/** Imports a CSV; stays pending until the measurement queries are refreshed. */
export function useImportMeasurementsCsv() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      file,
      skipInvalid,
    }: {
      file: File
      skipInvalid: boolean
    }) => {
      const result = await importMeasurementsCsv(file, { skipInvalid })

      await invalidateMeasurementData(queryClient)

      return result
    },
  })
}

export function useExportMeasurementsCsv() {
  return useMutation({ mutationFn: exportMeasurementsCsv })
}
