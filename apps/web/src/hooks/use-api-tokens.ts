import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { createApiToken, listApiTokens, revokeApiToken } from "@/api/api-tokens"
import { queryKeys } from "@/api/query-keys"

export function useApiTokens() {
  return useQuery({ queryFn: listApiTokens, queryKey: queryKeys.apiTokens })
}

/** Creates a token and returns the response; stays pending until the list is refreshed. */
export function useCreateApiToken() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (name: string) => {
      const created = await createApiToken(name)

      await queryClient.invalidateQueries({ queryKey: queryKeys.apiTokens })

      return created
    },
  })
}

/** Revokes a token by id; stays pending until the list is refreshed. */
export function useRevokeApiToken() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await revokeApiToken(id)
      await queryClient.invalidateQueries({ queryKey: queryKeys.apiTokens })
    },
  })
}
