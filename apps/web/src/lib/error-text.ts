import type { Language } from "@contracts/auth"
import type { ErrorCode, ErrorParams } from "@contracts/http"
import { ApiError } from "@errors"
import { formatDisplayDateFromIso } from "@/lib/date-format"
import { hasMessage, translate, type MessageKey } from "@domain/messages"
import { formatInputNumber } from "@/lib/number-format"

type ErrorText = { action: string; message: string }

/** What a request shows when the server sent no structured error; a typo here fails typecheck instead of showing the generic text. */
export type FallbackErrorCode =
  | "LOAD_DASHBOARD_FAILED"
  | "LOAD_HISTORY_FAILED"
  | "LOAD_MEASUREMENT_FAILED"
  | "SAVE_MEASUREMENT_FAILED"
  | "DELETE_MEASUREMENT_FAILED"
  | "EXPORT_CSV_FAILED"
  | "IMPORT_CSV_FAILED"
  | "IMPORT_RESPONSE_INVALID"
  | "ENABLE_REMINDER_FAILED"
  | "DISABLE_REMINDER_FAILED"
  | "SAVE_PROFILE_FAILED"
  | "DEV_LOGIN_FAILED"
  | "LOGIN_FAILED"
  | "LOGOUT_FAILED"
  | "DELETE_ACCOUNT_FAILED"
  | "LOAD_TRENDS_FAILED"
  | "LOAD_GOAL_HISTORY_FAILED"
  | "LOAD_GOAL_FAILED"
  | "SAVE_GOAL_FAILED"
  | "END_GOAL_FAILED"
  | "LOAD_API_TOKENS_FAILED"
  | "CREATE_API_TOKEN_FAILED"
  | "REVOKE_API_TOKEN_FAILED"
  | "LOAD_WATER_FAILED"
  | "SAVE_WATER_FAILED"

/** Codes the web raises itself: the request fallbacks, a form-only check and the generic text. Never in the server `ErrorCode` enum. */
type WebErrorCode =
  | FallbackErrorCode
  | "GOAL_DEADLINE_REQUIRED"
  | "GENERIC_ERROR"

type ErrorTextKey = `error.${ErrorCode | WebErrorCode}.${"action" | "message"}`

type Assert<T extends true> = T

/** Fails typecheck when a server or web error code has no text in the catalog. */
export type EveryErrorCodeHasText = Assert<
  [Exclude<ErrorTextKey, MessageKey>] extends [never] ? true : false
>

/** Params arrive raw and locale-neutral; the text shows numbers in the language's decimal notation, dates in its order and metrics by their catalog name. */
function formatParams(
  language: Language,
  params: ErrorParams,
): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => {
      if (key === "count" && typeof value === "number") {
        return [key, value]
      }

      if (typeof value === "number") {
        return [key, formatInputNumber(language, value)]
      }

      if (key === "date") {
        return [key, formatDisplayDateFromIso(language, value)]
      }

      const metricKey = `error.metric.${value}`

      if (key === "metric" && hasMessage(metricKey)) {
        return [key, translate(language, metricKey)]
      }

      return [key, value]
    }),
  )
}

/** The text of an error code in `language`; a code this web build doesn't know (a newer server's) gets the generic text. */
export function resolveErrorText(
  language: Language,
  code: string,
  params: ErrorParams = {},
): ErrorText {
  const known = hasMessage(`error.${code}.message`)
  const prefix = known ? `error.${code}` : "error.GENERIC_ERROR"
  // The server states weights in kg; the web passes `unit` when it shows another one.
  const formatted = known
    ? { unit: "kg", ...formatParams(language, params) }
    : {}

  return {
    action: translate(language, `${prefix}.action` as MessageKey, formatted),
    message: translate(language, `${prefix}.message` as MessageKey, formatted),
  }
}

/** What the UI shows for a failed request: the server's error or the request's fallback by code, the generic text for anything else. */
export function formatApiErrorMessage(
  language: Language,
  error: unknown,
): string {
  const { action, message } =
    error instanceof ApiError
      ? resolveErrorText(language, error.code, error.params)
      : resolveErrorText(language, "GENERIC_ERROR")

  return `${message} ${action}`
}
