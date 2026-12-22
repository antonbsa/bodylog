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
  WaterTodayResponse,
} from "@contracts/water"
import {
  createWaterContainer,
  deleteWaterContainer,
  deleteWaterLog,
  getWaterContainers,
  getWaterToday,
  makeWaterContainerDefault,
  putWaterLog,
  updateWaterContainer,
} from "@/api/water"
import { queryKeys } from "@/api/query-keys"
import { useUpdateProfile } from "@/hooks/use-session-user"
import { newUuid } from "@/lib/uuid"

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
 * `onSuccess` gets the client-made id, so the log can be undone. Saving lasts until today's total is refreshed, after a failure too.
 */
export function useLogWater(options: LogMutationOptions<string, number>) {
  const queryClient = useQueryClient()
  const isSaving = useIsMutating({ mutationKey: LOG_WATER_KEY }) > 0
  const { error, mutate, reset } = useMutation({
    ...options,
    mutationFn: async (amountMl: number) => {
      const id = newUuid()
      const refreshToday = () =>
        queryClient.invalidateQueries({ queryKey: queryKeys.waterTodayPrefix })

      try {
        await putWaterLog(id, { amountMl, loggedAt: new Date().toISOString() })
      } catch (error) {
        await refreshToday()

        // The server may have stored the log and only its answer got lost.
        const isStored = queryClient
          .getQueriesData<WaterTodayResponse>({
            queryKey: queryKeys.waterTodayPrefix,
          })
          .some(([, today]) => today?.logs.some((log) => log.id === id))

        if (!isStored) {
          throw error
        }

        return id
      }

      await refreshToday()

      return id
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

/** Deletes a log, as the toast's Undo; stays pending until today's total is refreshed. */
export function useDeleteWaterLog(options: LogMutationOptions<void, string>) {
  const queryClient = useQueryClient()

  return useMutation({
    ...options,
    mutationFn: async (logId: string) => {
      await deleteWaterLog(logId)
      await queryClient.invalidateQueries({
        queryKey: queryKeys.waterTodayPrefix,
      })
    },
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
