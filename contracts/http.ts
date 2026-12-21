import * as z from "zod"

/** Body of every success response that has nothing to return. */
export const OkResponse = z.strictObject({ ok: z.literal(true) })
export type OkResponse = z.infer<typeof OkResponse>

export const ErrorStatusCode = z.union([
  z.literal(400),
  z.literal(401),
  z.literal(404),
  z.literal(405),
  z.literal(500),
  z.literal(503),
])
export type ErrorStatusCode = z.infer<typeof ErrorStatusCode>

/** Every stable code an API error response can carry; clients translate by code, never by `message`. */
export const ErrorCode = z.enum([
  // Generic
  "INTERNAL_ERROR",
  "SERVICE_UNAVAILABLE",
  "METHOD_NOT_ALLOWED",
  "VALIDATION_FAILED",
  "RESOURCE_NOT_FOUND",
  "ROUTE_NOT_FOUND",
  "SESSION_INVALID",
  "API_TOKEN_INVALID",
  // Request validation
  "DUPLICATE_API_TOKEN_NAME",
  "INVALID_API_TOKEN_NAME",
  "API_TOKEN_LIMIT_REACHED",
  "INVALID_DATE",
  "INVALID_GOALS_RANGE",
  "INVALID_GOAL_START_DATE",
  "INVALID_MEASUREMENT_ID",
  "INVALID_MEASUREMENT_INPUT",
  "INVALID_MEASUREMENTS_QUERY",
  "INVALID_PROFILE_INPUT",
  "INVALID_PUSH_SUBSCRIPTION",
  "INVALID_WATER_CONTAINER",
  "INVALID_WATER_LOG",
  "INVALID_WATER_WINDOW",
  "WATER_CONTAINER_LIMIT_REACHED",
  "WATER_CONTAINER_NAME_TAKEN",
  "WATER_LAST_CONTAINER",
  "WATER_LOG_TIME_OUT_OF_RANGE",
  "WATER_TOTAL_BELOW_ZERO",
  // Not found
  "API_TOKEN_NOT_FOUND",
  "GOAL_NOT_FOUND",
  "MEASUREMENT_NOT_FOUND",
  "WATER_CONTAINER_NOT_FOUND",
  "WATER_LOG_NOT_FOUND",
  // CSV file level
  "CSV_FILE_REQUIRED",
  "CSV_EMPTY",
  "CSV_UNREADABLE",
  "CSV_MISSING_COLUMN",
  "CSV_DUPLICATE_COLUMN",
  "CSV_NO_VALID_ROWS",
  "CSV_INVALID_ROWS",
  // Goal domain rules
  "GOAL_TYPE_REQUIRED",
  "GOAL_TARGET_WEIGHT_REQUIRED",
  "GOAL_TARGET_WEIGHT_OUT_OF_RANGE",
  "GOAL_TOLERANCE_INVALID",
  "GOAL_MAINTAIN_HAS_PACE",
  "GOAL_DEADLINE_AND_RATE_BOTH_SET",
  "GOAL_DEADLINE_INVALID",
  "GOAL_DEADLINE_NOT_FUTURE",
  "GOAL_WEEKLY_RATE_INVALID",
  "GOAL_WEEKLY_RATE_TOO_SMALL",
  "GOAL_SECONDARY_TARGET_OUT_OF_RANGE",
  "GOAL_START_DATE_INVALID",
  "GOAL_START_DATE_IN_FUTURE",
  "GOAL_START_BEFORE_FIRST_WEIGHT",
  "GOAL_START_BEFORE_PREVIOUS_GOAL_END",
  "GOAL_START_AFTER_DEADLINE",
  "GOAL_NO_WEIGHT_RECORD",
  "GOAL_LOSE_TARGET_NOT_BELOW_CURRENT",
  "GOAL_GAIN_TARGET_NOT_ABOVE_CURRENT",
  "GOAL_SECONDARY_TARGET_EQUALS_CURRENT",
])
export type ErrorCode = z.infer<typeof ErrorCode>

/** Raw, locale-neutral values the client interpolates into the translated text (dates as `YYYY-MM-DD`, metrics as stable keys). */
export const ErrorParams = z.record(
  z.string(),
  z.union([z.string(), z.number()]),
)
export type ErrorParams = z.infer<typeof ErrorParams>

/** Body of every error response, built by `AppError.toJSON()`. */
export const SerializedAppError = z.strictObject({
  action: z.string(),
  code: ErrorCode,
  message: z.string(),
  name: z.string(),
  params: ErrorParams.optional(),
  statusCode: ErrorStatusCode,
})
export type SerializedAppError = z.infer<typeof SerializedAppError>
