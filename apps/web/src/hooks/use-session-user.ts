import { useQuery } from "@tanstack/react-query"

import { getSessionUser } from "@/api/auth"
import { queryKeys } from "@/api/query-keys"

export function useSessionUser() {
  return useQuery({
    queryFn: getSessionUser,
    queryKey: queryKeys.sessionUser,
    staleTime: Infinity,
  })
}
