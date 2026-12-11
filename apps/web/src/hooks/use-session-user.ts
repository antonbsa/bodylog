import { useQuery } from "@tanstack/react-query"

import { sessionQueryOptions } from "@/hooks/use-session"

export function useSessionUser() {
  return useQuery(sessionQueryOptions)
}
