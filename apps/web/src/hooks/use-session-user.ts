import { useRef } from "react"
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query"

import type {
  Language,
  OptionalMeasurementField,
  SessionUser,
  UpdateProfileRequest,
} from "@contracts/auth"
import { devLogin } from "@/api/auth"
import { saveProfile } from "@/api/profile-queue-store"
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

/** Saves profile fields (queued while offline) and replaces the cached session user with the response; `options` add callbacks that outlive the component, unlike those of `mutate`. */
export function useUpdateProfile<TContext = unknown>(
  options: Omit<
    UseMutationOptions<SessionUser, Error, UpdateProfileRequest, TContext>,
    "mutationFn"
  > = {},
) {
  const queryClient = useQueryClient()

  return useMutation({
    ...options,
    mutationFn: async (update: UpdateProfileRequest) => {
      const { user } = await saveProfile(queryClient, update)

      queryClient.setQueryData(queryKeys.sessionUser, user)

      return user
    },
  })
}

/**
 * Saves the account's language. After a failed save, `onFailure` gets the language the account has confirmed (the cached session's, read at that moment), falling back to `shownLanguage` from when the save started.
 * Saves run one after another, so an earlier failure cannot revert over a later success.
 */
export function useSaveLanguage(
  shownLanguage: Language,
  onFailure: (error: unknown, confirmedLanguage: Language) => void,
) {
  const queryClient = useQueryClient()

  return useUpdateProfile<Language>({
    onError: (error, _update, shownBefore) => {
      const confirmed =
        queryClient.getQueryData<SessionUser | null>(queryKeys.sessionUser)
          ?.language ?? shownBefore

      if (confirmed) {
        onFailure(error, confirmed)
      }
    },
    onMutate: () => shownLanguage,
    scope: { id: "language" },
  })
}

/** Saves the height; stays pending until the measurement queries are refreshed. */
export function useSaveHeight() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (heightCm: number) => {
      const { queued, user } = await saveProfile(queryClient, { heightCm })

      queryClient.setQueryData(queryKeys.sessionUser, user)

      // BMI on every screen comes from the height; a queued height refreshes it once sent.
      if (!queued) {
        await invalidateMeasurementData(queryClient)
      }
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
      saveProfile(
        queryClient,
        { measurementFields: next },
        AbortSignal.timeout(SAVE_TIMEOUT_MS),
      ).then(({ user }) => user),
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
