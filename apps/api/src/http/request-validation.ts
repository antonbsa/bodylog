import type { Context } from "hono"
import type * as z from "zod"

import type { ErrorCode, ErrorParams } from "../../../../contracts/http"
import type { GoalErrorCode, GoalValidation } from "../../../../domain/goal"
import { NotFoundError, ValidationError } from "../../../../infra/errors"
import { API_TOKEN_NAME_MAX_LENGTH } from "../../../../domain/api-token"
import {
  WATER_CONTAINERS_MAX,
  WATER_LOG_MAX_AGE_DAYS,
  WATER_LOG_MAX_AHEAD_MINUTES,
} from "../../../../domain/water"

type ErrorDetails = {
  action: string
  message: string
  params?: ErrorParams
}

export type ValidationErrorCode =
  | "DUPLICATE_API_TOKEN_NAME"
  | "INVALID_API_TOKEN_NAME"
  | "INVALID_DATE"
  | "INVALID_GOALS_RANGE"
  | "INVALID_MEASUREMENT_ID"
  | "INVALID_MEASUREMENT_INPUT"
  | "INVALID_MEASUREMENTS_QUERY"
  | "INVALID_PROFILE_INPUT"
  | "INVALID_PUSH_SUBSCRIPTION"
  | "INVALID_WATER_CONTAINER"
  | "INVALID_WATER_LOG"
  | "INVALID_WATER_WINDOW"
  | "WATER_CONTAINER_LIMIT_REACHED"
  | "WATER_CONTAINER_NAME_TAKEN"
  | "WATER_LAST_CONTAINER"
  | "WATER_LOG_TIME_OUT_OF_RANGE"
  | "WATER_TOTAL_BELOW_ZERO"

type NotFoundErrorCode =
  | "API_TOKEN_NOT_FOUND"
  | "GOAL_NOT_FOUND"
  | "MEASUREMENT_NOT_FOUND"
  | "WATER_CONTAINER_NOT_FOUND"
  | "WATER_LOG_NOT_FOUND"

const VALIDATION_ERROR_DETAILS: Record<ValidationErrorCode, ErrorDetails> = {
  DUPLICATE_API_TOKEN_NAME: {
    action: "Choose another token name.",
    message: "A token with that name already exists.",
  },
  INVALID_API_TOKEN_NAME: {
    action: `Use a name of 1 to ${API_TOKEN_NAME_MAX_LENGTH} characters.`,
    message: "Invalid token name.",
    params: { max: API_TOKEN_NAME_MAX_LENGTH },
  },
  INVALID_DATE: {
    action: "Use a real calendar date in the format YYYY-MM-DD.",
    message: "Invalid date.",
  },
  INVALID_GOALS_RANGE: {
    action: "Use a start date on or before the end date.",
    message: "Invalid range.",
  },
  INVALID_MEASUREMENT_ID: {
    action: "Refresh the history and try again.",
    message: "Invalid measurement id.",
  },
  INVALID_MEASUREMENT_INPUT: {
    action: "Check the measurement fields and try again.",
    message: "Invalid measurement data.",
  },
  INVALID_MEASUREMENTS_QUERY: {
    action: "Check the list filters and try again.",
    message: "Invalid list parameters.",
  },
  INVALID_PROFILE_INPUT: {
    action: "Check the profile data and try again.",
    message: "Invalid profile data.",
  },
  INVALID_PUSH_SUBSCRIPTION: {
    action: "Enable the reminder again and retry.",
    message: "Invalid push subscription.",
  },
  INVALID_WATER_CONTAINER: {
    action: "Use a name of 1 to 30 characters and 10 to 3,000 ml.",
    message: "Invalid container data.",
  },
  INVALID_WATER_LOG: {
    action:
      "Use an id of 1 to 64 characters and 10 to 3,000 ml, added or removed.",
    message: "Invalid water log.",
  },
  INVALID_WATER_WINDOW: {
    action: "Set the stop time after the reminder time.",
    message: "The stop time must be after the reminder time.",
  },
  WATER_CONTAINER_LIMIT_REACHED: {
    action: "Delete a container to create another.",
    message: `The container limit of ${WATER_CONTAINERS_MAX} was reached.`,
    params: { max: WATER_CONTAINERS_MAX },
  },
  WATER_CONTAINER_NAME_TAKEN: {
    action: "Choose another container name.",
    message: "A container with that name already exists.",
  },
  WATER_LAST_CONTAINER: {
    action: "Create another container first.",
    message: "The last container can't be deleted.",
  },
  WATER_LOG_TIME_OUT_OF_RANGE: {
    action: "Log the drink again from the current time.",
    message: `A log's time must be within the last ${WATER_LOG_MAX_AGE_DAYS} days and at most ${WATER_LOG_MAX_AHEAD_MINUTES} minutes ahead.`,
    params: {
      maxAgeDays: WATER_LOG_MAX_AGE_DAYS,
      maxAheadMinutes: WATER_LOG_MAX_AHEAD_MINUTES,
    },
  },
  WATER_TOTAL_BELOW_ZERO: {
    action: "Remove a smaller amount.",
    message: "A day's water can't go below 0 ml.",
  },
}

const NOT_FOUND_ERROR_DETAILS: Record<NotFoundErrorCode, ErrorDetails> = {
  API_TOKEN_NOT_FOUND: {
    action: "Refresh the token list and try again.",
    message: "Token not found.",
  },
  GOAL_NOT_FOUND: {
    action: "Set a goal and try again.",
    message: "There is no active goal.",
  },
  MEASUREMENT_NOT_FOUND: {
    action: "Refresh the history and try again.",
    message: "Measurement not found.",
  },
  WATER_CONTAINER_NOT_FOUND: {
    action: "Refresh the containers and try again.",
    message: "Container not found.",
  },
  WATER_LOG_NOT_FOUND: {
    action: "Refresh today's water and try again.",
    message: "Water log not found.",
  },
}

/** Parses `value` with `schema`, throwing the `code` validation error (never the schema's own issues) when it doesn't fit. */
export function parseInput<S extends z.ZodType>(
  schema: S,
  value: unknown,
  code: ValidationErrorCode,
): z.output<S> {
  const result = schema.safeParse(value)

  if (!result.success) {
    throw createValidationError(code)
  }

  return result.data
}

/** The JSON body of the request, parsed with `schema`; a body that isn't JSON is invalid like any other. */
export async function parseBody<S extends z.ZodType>(
  c: Context,
  schema: S,
  code: ValidationErrorCode,
): Promise<z.output<S>> {
  return parseInput(schema, await c.req.json().catch(() => null), code)
}

/** The query string of the request, parsed with `schema`. */
export function parseQuery<S extends z.ZodType>(
  c: Context,
  schema: S,
  code: ValidationErrorCode,
): z.output<S> {
  return parseInput(schema, c.req.query(), code)
}

export function createValidationError(
  code: ValidationErrorCode,
): ValidationError {
  return new ValidationError({ ...VALIDATION_ERROR_DETAILS[code], code })
}

export function createNotFoundError(code: NotFoundErrorCode): NotFoundError {
  return new NotFoundError({ ...NOT_FOUND_ERROR_DETAILS[code], code })
}

const GOAL_ERROR_MESSAGES: Record<
  GoalErrorCode,
  (params: ErrorParams) => string
> = {
  GOAL_TYPE_REQUIRED: () => "Choose lose, gain or maintain.",
  GOAL_TARGET_WEIGHT_REQUIRED: () => "The target weight is required.",
  GOAL_TARGET_WEIGHT_OUT_OF_RANGE: (p) =>
    `The target weight must be between ${p.min} and ${p.max}.`,
  GOAL_TOLERANCE_INVALID: () => "The tolerance must be greater than zero.",
  GOAL_MAINTAIN_HAS_PACE: () =>
    "A maintain goal has no deadline or weekly rate.",
  GOAL_DEADLINE_AND_RATE_BOTH_SET: () =>
    "Choose a deadline or a weekly rate, not both.",
  GOAL_DEADLINE_INVALID: () => "The deadline must be a valid date.",
  GOAL_DEADLINE_NOT_FUTURE: () => "The deadline must be a future date.",
  GOAL_WEEKLY_RATE_INVALID: () => "The weekly rate must be greater than zero.",
  GOAL_WEEKLY_RATE_TOO_SMALL: (p) =>
    `The weekly rate must be at least ${p.min} kg.`,
  GOAL_SECONDARY_TARGET_OUT_OF_RANGE: (p) =>
    `The ${p.metric} target must be between ${p.min} and ${p.max}.`,
  GOAL_START_DATE_INVALID: () => "The start date must be a valid date.",
  GOAL_START_DATE_IN_FUTURE: () => "The start date cannot be in the future.",
  GOAL_START_BEFORE_FIRST_WEIGHT: (p) =>
    `The goal must start on or after ${p.date}, the first weight record.`,
  GOAL_START_BEFORE_PREVIOUS_GOAL_END: (p) =>
    `The goal must start after ${p.date}, when the previous goal ended.`,
  GOAL_START_AFTER_DEADLINE: () => "The goal must start before its deadline.",
  GOAL_NO_WEIGHT_RECORD: () => "Record a weight before setting a goal.",
  GOAL_LOSE_TARGET_NOT_BELOW_CURRENT: (p) =>
    `To lose weight, the target must be below the current weight (${p.current} kg).`,
  GOAL_GAIN_TARGET_NOT_ABOVE_CURRENT: (p) =>
    `To gain weight, the target must be above the current weight (${p.current} kg).`,
  GOAL_SECONDARY_TARGET_EQUALS_CURRENT: (p) =>
    `The ${p.metric} target must differ from the current value (${p.current}).`,
}

/** A goal the domain rules refuse, with the English developer text of its code. */
export function createGoalValidationError(
  failure: Extract<GoalValidation, { ok: false }>,
): ValidationError {
  return new ValidationError({
    action: "Check the goal data and try again.",
    code: failure.code,
    message: GOAL_ERROR_MESSAGES[failure.code](failure.params ?? {}),
    params: failure.params,
  })
}

/** The goal start date the request carries is unusable (not a date, or in the future). */
export function createGoalStartDateError(): ValidationError {
  return new ValidationError({
    action: "Check the goal data and try again.",
    code: "INVALID_GOAL_START_DATE",
    message: "Use a valid start date that is not in the future.",
  })
}

export function createCsvFileError(details: {
  action?: string
  code: ErrorCode
  message: string
  params?: ErrorParams
}): ValidationError {
  return new ValidationError({
    ...details,
    action: details.action ?? "Check the CSV file and try again.",
  })
}

export function createCsvInvalidRowsError(
  invalidRows: number,
): ValidationError {
  return new ValidationError({
    action: "Fix the file or skip the invalid rows when importing.",
    code: "CSV_INVALID_ROWS",
    message:
      invalidRows === 1
        ? "The file has 1 invalid row. No measurements were imported."
        : `The file has ${invalidRows} invalid rows. No measurements were imported.`,
    params: { count: invalidRows },
  })
}

export function createApiTokenLimitError(maxTokens: number): ValidationError {
  return new ValidationError({
    action: "Revoke a token to create another.",
    code: "API_TOKEN_LIMIT_REACHED",
    message: `The token limit of ${maxTokens} was reached.`,
    params: { max: maxTokens },
  })
}
