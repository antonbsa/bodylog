import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query"

import type {
  WaterContainerInput,
  WaterContainerUpdate,
} from "@contracts/water"
import {
  createWaterContainer,
  deleteWaterContainer,
  getWaterContainers,
  getWaterToday,
  makeWaterContainerDefault,
  updateWaterContainer,
} from "@/api/water"
import { isNetworkError } from "@/api/client"
import { queryKeys } from "@/api/query-keys"
import { undoWaterLog, writeWaterLog } from "@/api/water-queue-store"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useUpdateProfile } from "@/hooks/use-session-user"
import { useWaterQueueEntries } from "@/hooks/use-water-queue"
import { toIsoDate } from "@/lib/date-format"
import { newUuid } from "@/lib/uuid"
import { shownWaterToday, type DeviceWaterLog } from "@/lib/water-queue"

const EMPTY_TODAY = { logs: [], totalMl: 0 }

/** The account's containers; disabled while Water is off. */
export function useWaterContainers(enabled: boolean) {
  return useQuery({
    enabled,
    queryFn: getWaterContainers,
    queryKey: queryKeys.waterContainers,
  })
}

/** The Water logs and total of `today`, the device's local date; disabled while Water is off. */
export function useWaterToday(today: string, enabled: boolean) {
  return useQuery({
    enabled,
    queryFn: getWaterToday,
    queryKey: queryKeys.waterToday(today),
  })
}

/**
 * Today's water as the card shows it, pending changes included; `today` is null until there is something to show.
 * With no server to ask, a date the device never loaded starts at zero.
 */
export function useShownWaterToday(date: string) {
  const query = useWaterToday(date, true)
  const online = useOnlineStatus()
  const queued = useWaterQueueEntries()
  const server =
    query.data ??
    (!online || isNetworkError(query.error) ? EMPTY_TODAY : undefined)

  return {
    error: query.error,
    isError: query.isError,
    refetch: query.refetch,
    today: server ? shownWaterToday(server, queued, date) : null,
  }
}

/** Runs a container write and stays pending until the container list is refreshed. */
function useContainerMutation<TInput>(
  write: (input: TInput) => Promise<unknown>,
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: TInput) => {
      await write(input)
      await queryClient.invalidateQueries({
        queryKey: queryKeys.waterContainers,
      })
    },
  })
}

export function useCreateWaterContainer() {
  return useContainerMutation((input: WaterContainerInput) =>
    createWaterContainer(input),
  )
}

export function useUpdateWaterContainer() {
  return useContainerMutation(
    ({ id, update }: { id: string; update: WaterContainerUpdate }) =>
      updateWaterContainer(id, update),
  )
}

export function useMakeWaterContainerDefault() {
  return useContainerMutation((id: string) => makeWaterContainerDefault(id))
}

export function useDeleteWaterContainer() {
  return useContainerMutation((id: string) => deleteWaterContainer(id))
}

/** Callbacks that outlive the component, unlike those of `mutate`: the user can leave Home before a log or its Undo settles. */
type LogMutationOptions<TData, TInput> = Pick<
  UseMutationOptions<TData, Error, TInput>,
  "onError" | "onSuccess"
>

const LOG_WATER_KEY = ["log-water"]

/**
 * Logs a signed amount now (negative removes water), one at a time: `log` ignores a call while another is saving, even one started before leaving Home.
 * `onSuccess` gets the log, so it can be undone, whether the server has it or it waits in the Water queue.
 */
export function useLogWater(
  options: LogMutationOptions<DeviceWaterLog, number>,
) {
  const queryClient = useQueryClient()
  const isSaving = useIsMutating({ mutationKey: LOG_WATER_KEY }) > 0
  const { error, mutate, reset } = useMutation({
    ...options,
    mutationFn: async (amountMl: number) => {
      const now = new Date()
      const log = {
        amountMl,
        date: toIsoDate(now),
        id: newUuid(),
        loggedAt: now.toISOString(),
      }

      await writeWaterLog(queryClient, log)

      return log
    },
    mutationKey: LOG_WATER_KEY,
  })

  return {
    error,
    isSaving,
    log: (amountMl: number) => {
      // Read from the cache: `isSaving` only changes on the next render, after a double tap.
      if (queryClient.isMutating({ mutationKey: LOG_WATER_KEY }) === 0) {
        mutate(amountMl)
      }
    },
    reset,
  }
}

/** Undoes a log, as the toast's Undo; stays pending until it is deleted or queued. */
export function useDeleteWaterLog(
  options: LogMutationOptions<void, DeviceWaterLog>,
) {
  const queryClient = useQueryClient()

  return useMutation({
    ...options,
    mutationFn: (log: DeviceWaterLog) => undoWaterLog(queryClient, log),
  })
}

/** Saves the Water profile fields; turning Water on creates the first container, so the water queries refresh. */
export function useSaveWaterSettings() {
  const queryClient = useQueryClient()

  return useUpdateProfile({
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.water }),
  })
}
