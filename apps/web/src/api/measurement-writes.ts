import type { QueryClient } from "@tanstack/react-query"

import { isNetworkError } from "@/api/client"
import {
  deleteMeasurement,
  getMeasurementByDate,
  saveMeasurementByDate,
} from "@/api/measurements"
import { queueDelete, queueSave, shouldQueueWrite } from "@/api/outbox-store"
import { invalidateMeasurementData, queryKeys } from "@/api/query-keys"
import type {
  MeasurementInput,
  MeasurementLookup,
} from "@contracts/measurements"

/** How a write ended: sent to the server, or kept in the outbox to sync later. */
export type WriteResult = "queued" | "sent"

/** Awaits fresh data for what Home reads, so it never mounts on pre-write cache; failed refetches don't throw. */
async function refreshHomeData(queryClient: QueryClient) {
  // Invalidation refetches only active queries; Home's queries are inactive while Entry is open.
  await Promise.all([
    invalidateMeasurementData(queryClient),
    ...[queryKeys.dashboard, queryKeys.sevenDays].map((queryKey) =>
      queryClient.refetchQueries({ exact: true, queryKey, type: "inactive" }),
    ),
  ])
}

/**
 * Runs a direct write, or queues it when the device is offline, the date already has a queued change that a direct write would overtake, or the connection drops mid-request.
 * A direct write resolves once Home's data is fresh.
 */
async function write(
  queryClient: QueryClient,
  date: string,
  send: () => Promise<void>,
  queue: () => Promise<void>,
): Promise<WriteResult> {
  if (shouldQueueWrite(date)) {
    await queue()

    return "queued"
  }

  try {
    await send()
  } catch (error) {
    // A device that still reported online lost the connection under the request.
    if (!isNetworkError(error)) {
      throw error
    }

    await queue()

    return "queued"
  }

  await refreshHomeData(queryClient)

  return "sent"
}

/** Saves the record of a date. */
export function saveMeasurementOfDate(
  queryClient: QueryClient,
  date: string,
  input: MeasurementInput,
): Promise<WriteResult> {
  return write(
    queryClient,
    date,
    async () => {
      await saveMeasurementByDate(date, input)
    },
    () => queueSave(queryClient, date, input),
  )
}

/** Deletes the record of a date; a date with no record on the server has nothing to send. */
export function deleteMeasurementOfDate(
  queryClient: QueryClient,
  date: string,
): Promise<WriteResult> {
  return write(
    queryClient,
    date,
    async () => {
      const id = await recordIdOf(queryClient, date)

      if (id !== undefined) {
        await deleteMeasurement(id)
      }
    },
    () => queueDelete(queryClient, date),
  )
}

/** The server's id for the date's record: the cached one, else a lookup. */
async function recordIdOf(queryClient: QueryClient, date: string) {
  const cached = queryClient.getQueryData<MeasurementLookup | null>(
    queryKeys.measurementByDate(date),
  )

  return (cached ?? (await getMeasurementByDate(date)))?.item.id
}
