import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import type { GoalInput } from "@contracts/goals"
import {
  endGoal,
  getGoal,
  getGoalAtStart,
  getGoalHistory,
  saveGoal,
} from "@/api/goal"
import { queryKeys } from "@/api/query-keys"

/** The current goal response, shared by every screen that reads it. */
export function useGoal() {
  return useQuery({ queryFn: getGoal, queryKey: queryKeys.goal })
}

/** The goal response with the start reference of `startDate`; disabled while `enabled` is false. */
export function useGoalAtStart(startDate: string, enabled: boolean) {
  return useQuery({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: () => getGoalAtStart(startDate),
    queryKey: queryKeys.goalAtStart(startDate),
  })
}

/** Every goal version the user has had, oldest start first. */
export function useGoalHistory() {
  return useQuery({ queryFn: getGoalHistory, queryKey: queryKeys.goalHistory })
}

/** Saves the goal; stays pending until the goal queries are refreshed. */
export function useSaveGoal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: GoalInput) => {
      const goal = await saveGoal(input)

      await queryClient.invalidateQueries({ queryKey: queryKeys.goal })

      return goal
    },
  })
}

/** Ends the active goal; stays pending until the goal queries are refreshed. */
export function useEndGoal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      await endGoal()
      await queryClient.invalidateQueries({ queryKey: queryKeys.goal })
    },
  })
}
