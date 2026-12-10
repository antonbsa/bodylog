import type { GoalListResponse } from "../../../../../contracts/goals"
import { isDateOnly } from "../../../../../domain/date"
import { GoalRepository } from "../../db/repositories/goals"
import { createValidationError } from "../../http/request-validation"

type GoalListFilters = {
  from: string | null
  to: string | null
}

/** Lists the user's goals overlapping the inclusive range, oldest first, for the history route and the MCP tool; throws a validation error for a malformed bound or `from` after `to`. */
export async function listGoals(
  db: D1Database,
  userId: string,
  { from, to }: GoalListFilters,
): Promise<GoalListResponse> {
  if (
    (from !== null && !isDateOnly(from)) ||
    (to !== null && !isDateOnly(to))
  ) {
    throw createValidationError("INVALID_DATE")
  }

  if (from !== null && to !== null && from > to) {
    throw createValidationError("INVALID_GOALS_RANGE")
  }

  const items = await new GoalRepository(db, userId).list({
    ...(from === null ? {} : { from }),
    ...(to === null ? {} : { to }),
  })

  return { items }
}
