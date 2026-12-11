import { useRef } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type {
  OptionalMeasurementField,
  SessionUser,
  UpdateProfileRequest,
} from "@contracts/auth"
import { devLogin, updateProfile } from "@/api/auth"
import { invalidateMeasurementData, queryKeys } from "@/api/query-keys"
import { sessionQueryOptions } from "@/hooks/use-session"
import {
  enabledMeasurementFields,
  toggleMeasurementField,
} from "@/lib/measurement-fields"

// A request that never answers would hold every later save in the queue behind it.
const SAVE_TIMEOUT_MS = 15_000

export function useSessionUser() {
  return useQuery(sessionQueryOptions)
}

/** Saves profile fields and replaces the cached session user with the response. */
export function useUpdateProfile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (update: UpdateProfileRequest) => {
      const updated = await updateProfile(update)

      queryClient.setQueryData(queryKeys.sessionUser, updated)

      return updated
    },
  })
}

/** Saves the height; stays pending until the measurement queries are refreshed. */
export function useSaveHeight() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (heightCm: number) => {
      const updated = await updateProfile({ heightCm })

      queryClient.setQueryData(queryKeys.sessionUser, updated)
      // BMI on every screen comes from the height.
      await invalidateMeasurementData(queryClient)
    },
  })
}

/**
 * Returns a toggle that flips an optional measurement field in the cache at once and saves it in the background.
 * `onError` receives the failure of the latest save, after the field list reverted to the last confirmed one.
 */
export function useToggleMeasurementField(onError: (error: unknown) => void) {
  const queryClient = useQueryClient()
  const user = useSessionUser().data ?? null
  const latestSave = useRef(0)
  const confirmedFields = useRef(user?.measurementFields ?? null)

  if (user && confirmedFields.current === null) {
    confirmedFields.current = user.measurementFields
  }

  const mutation = useMutation({
    mutationFn: ({
      next,
    }: {
      next: OptionalMeasurementField[]
      save: number
    }) =>
      updateProfile(
        { measurementFields: next },
        AbortSignal.timeout(SAVE_TIMEOUT_MS),
      ),
    onError: (error, { save }) => {
      // A superseded failure stays silent: the later save carries its change.
      if (save !== latestSave.current) {
        return
      }

      // Only the field list reverts; other profile edits made since stay.
      queryClient.setQueryData<SessionUser>(
        queryKeys.sessionUser,
        (cached) =>
          cached && {
            ...cached,
            measurementFields: confirmedFields.current ?? [],
          },
      )
      onError(error)
    },
    onSuccess: (updated, { save }) => {
      confirmedFields.current = updated.measurementFields

      if (save === latestSave.current) {
        queryClient.setQueryData(queryKeys.sessionUser, updated)
      }
    },
    // Saves run one after another so the server applies them in click order; only the latest one writes the cache.
    scope: { id: "measurement-fields" },
  })

  return function toggle(field: OptionalMeasurementField, on: boolean) {
    const current = queryClient.getQueryData<SessionUser>(queryKeys.sessionUser)

    if (!current) {
      return
    }

    const next = toggleMeasurementField(
      enabledMeasurementFields(current),
      field,
      on,
    )
    const save = ++latestSave.current

    queryClient.setQueryData(queryKeys.sessionUser, {
      ...current,
      measurementFields: next,
    })
    mutation.mutate({ next, save })
  }
}

/** Dev login never throws: the result says whether it worked. */
export function useDevLogin() {
  return useMutation({ mutationFn: devLogin })
}
