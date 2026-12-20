import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query"
import { useLanguage } from "@/hooks/use-language"
import { useEffect, useMemo } from "react"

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

export type RegistrationData = {
  date: string
  /** The user's height, sent only with an existing record (edit mode); null while unset. */
  heightCm: number | null
  measurement: Measurement | null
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
    // The hint is optional, so a failed lookup must not block the form.
    queryFn: () =>
      listMeasurements({ limit: 1, to: addDays(date, -1) }).catch(() => []),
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
  const lookupData = lookup.data
  const previousItems = previous.data

  // Stable while the query data is unchanged: the screen resets the form when this reference changes.
  const data = useMemo<RegistrationData | null>(
    () =>
      lookupData === undefined || previousItems === undefined
        ? null
        : {
            date,
            heightCm: lookupData?.heightCm ?? null,
            measurement: lookupData?.item ?? null,
            previous: previousItems[0] ?? null,
          },
    [date, lookupData, previousItems],
  )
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
  return useQuery({
    queryFn: () => listMeasurements({ limit: 7, to: today }),
    queryKey: queryKeys.sevenDays(today),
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
  return useQuery({ queryFn: getTrends, queryKey: queryKeys.trends })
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

/** Saves the record of a date; stays pending until Home's data is fresh. */
export function useSaveMeasurement() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      date,
      input,
    }: {
      date: string
      input: MeasurementInput
    }) => {
      await saveMeasurementByDate(date, input)
      await refreshHomeData(queryClient)
    },
  })
}

/** Deletes a record by id; stays pending until Home's data is fresh. */
export function useDeleteMeasurement() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await deleteMeasurement(id)
      await refreshHomeData(queryClient)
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
