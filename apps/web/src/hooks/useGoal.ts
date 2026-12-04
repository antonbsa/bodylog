import { useQuery } from "@tanstack/react-query"

import { getGoal } from "../api/goal"
import { queryKeys } from "../api/queryKeys"

/** The current goal response, shared by every screen that reads it. */
export function useGoal() {
  return useQuery({ queryFn: getGoal, queryKey: queryKeys.goal })
}
