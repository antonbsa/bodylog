import { isDateOnly } from "../../../../../domain/date"
import { createValidationError } from "../../http/request-validation"

/** A collector query's inclusive date range; null leaves a side open. */
export type DateBounds = {
  from: string | null
  to: string | null
}

/** Throws the `INVALID_DATE` validation error for a malformed bound; `from` after `to` passes and matches nothing. */
export function assertDateBounds({ from, to }: DateBounds): void {
  if (
    (from !== null && !isDateOnly(from)) ||
    (to !== null && !isDateOnly(to))
  ) {
    throw createValidationError("INVALID_DATE")
  }
}
