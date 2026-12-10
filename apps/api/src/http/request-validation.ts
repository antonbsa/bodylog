import type { Context } from "hono"
import type * as z from "zod"

import { NotFoundError, ValidationError } from "../../../../infra/errors"
import {
  API_TOKEN_NAME_MAX_LENGTH,
  normalizeApiTokenName,
} from "../../../../domain/api-token"
import { isWithinHeightLimit } from "../../../../domain/measurement"
import { isOptionalMeasurementField } from "../../../../domain/measurement-fields"
import { isReminderTime } from "../../../../domain/reminder"
import type { UpdateProfileRequest } from "../../../../contracts/auth"
import type { PushSubscriptionRequest } from "../../../../contracts/push"

type ErrorDetails = {
  action: string
  message: string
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

type NotFoundErrorCode =
  | "API_TOKEN_NOT_FOUND"
  | "GOAL_NOT_FOUND"
  | "MEASUREMENT_NOT_FOUND"

const VALIDATION_ERROR_DETAILS: Record<ValidationErrorCode, ErrorDetails> = {
  DUPLICATE_API_TOKEN_NAME: {
    action: "Escolha outro nome para o token.",
    message: "Já existe um token com esse nome.",
  },
  INVALID_API_TOKEN_NAME: {
    action: `Use um nome de 1 a ${API_TOKEN_NAME_MAX_LENGTH} caracteres.`,
    message: "Nome do token inválido.",
  },
  INVALID_DATE: {
    action: "Use uma data real do calendário no formato YYYY-MM-DD.",
    message: "Data inválida.",
  },
  INVALID_GOALS_RANGE: {
    action: "Use uma data inicial anterior ou igual à data final.",
    message: "Período inválido.",
  },
  INVALID_MEASUREMENT_ID: {
    action: "Atualize o histórico e tente novamente.",
    message: "Identificador da medida inválido.",
  },
  INVALID_MEASUREMENT_INPUT: {
    action: "Revise os campos da medida e tente novamente.",
    message: "Dados da medida inválidos.",
  },
  INVALID_MEASUREMENTS_QUERY: {
    action: "Revise os filtros de listagem e tente novamente.",
    message: "Parâmetros de listagem inválidos.",
  },
  INVALID_PROFILE_INPUT: {
    action: "Revise os dados do perfil e tente novamente.",
    message: "Dados do perfil inválidos.",
  },
  INVALID_PUSH_SUBSCRIPTION: {
    action: "Ative o lembrete de novo e tente outra vez.",
    message: "Inscrição de notificações inválida.",
  },
}

const NOT_FOUND_ERROR_DETAILS: Record<NotFoundErrorCode, ErrorDetails> = {
  API_TOKEN_NOT_FOUND: {
    action: "Atualize a lista de tokens e tente novamente.",
    message: "Token não encontrado.",
  },
  GOAL_NOT_FOUND: {
    action: "Defina uma meta e tente novamente.",
    message: "Você não tem uma meta ativa.",
  },
  MEASUREMENT_NOT_FOUND: {
    action: "Atualize o histórico e tente novamente.",
    message: "Medida não encontrada.",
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
  return new ValidationError(VALIDATION_ERROR_DETAILS[code])
}

export function createNotFoundError(code: NotFoundErrorCode): NotFoundError {
  return new NotFoundError(NOT_FOUND_ERROR_DETAILS[code])
}

/** A goal the domain rules refuse; `message` is the domain's own pt-BR text. */
export function createGoalValidationError(message: string): ValidationError {
  return new ValidationError({
    action: "Revise os dados da meta e tente novamente.",
    message,
  })
}

export function createCsvFileError(
  message: string,
  action = "Revise o arquivo CSV e tente novamente.",
): ValidationError {
  return new ValidationError({ action, message })
}

export function createCsvInvalidRowsError(
  invalidRows: number,
): ValidationError {
  return new ValidationError({
    action: "Corrija o arquivo ou pule as linhas inválidas na importação.",
    message:
      invalidRows === 1
        ? "O arquivo tem 1 linha inválida. Nenhuma medida foi importada."
        : `O arquivo tem ${invalidRows} linhas inválidas. Nenhuma medida foi importada.`,
  })
}

export function createApiTokenLimitError(maxTokens: number): ValidationError {
  return new ValidationError({
    action: "Revogue um token para criar outro.",
    message: `Você já tem ${maxTokens} tokens.`,
  })
}

/** The normalized `name` of a `POST /api/tokens` body, or null when it is missing or invalid. */
export function parseApiTokenName(body: unknown): string | null {
  return isRecord(body) && typeof body.name === "string"
    ? normalizeApiTokenName(body.name)
    : null
}

/** A push service endpoint: an https URL. */
function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string") {
    return false
  }

  try {
    return new URL(value).protocol === "https:"
  } catch {
    return false
  }
}

/** The endpoint of a `DELETE /api/push-subscriptions` body. */
export function parsePushEndpoint(body: unknown): string | null {
  return isRecord(body) && isPushEndpoint(body.endpoint) ? body.endpoint : null
}

/** A `POST /api/push-subscriptions` body, the shape of `PushSubscription.toJSON()`. */
export function parsePushSubscription(
  body: unknown,
): PushSubscriptionRequest | null {
  if (!isRecord(body) || !isPushEndpoint(body.endpoint)) {
    return null
  }

  const { keys } = body

  if (
    !isRecord(keys) ||
    typeof keys.auth !== "string" ||
    keys.auth === "" ||
    typeof keys.p256dh !== "string" ||
    keys.p256dh === ""
  ) {
    return null
  }

  return {
    endpoint: body.endpoint,
    keys: { auth: keys.auth, p256dh: keys.p256dh },
  }
}

/** A `PATCH /api/me` body with at least one valid field. */
export function parseProfileInput(body: unknown): UpdateProfileRequest | null {
  if (
    !isRecord(body) ||
    (!("heightCm" in body) &&
      !("timeZone" in body) &&
      !("reminderTime" in body) &&
      !("measurementFields" in body))
  ) {
    return null
  }

  const update: UpdateProfileRequest = {}

  if ("heightCm" in body) {
    const { heightCm } = body

    if (
      heightCm !== null &&
      !(isFiniteNumber(heightCm) && isWithinHeightLimit(heightCm))
    ) {
      return null
    }

    update.heightCm = heightCm
  }

  if ("timeZone" in body) {
    if (!isTimeZone(body.timeZone)) {
      return null
    }

    update.timeZone = body.timeZone
  }

  if ("reminderTime" in body) {
    const { reminderTime } = body

    if (reminderTime !== null && !isReminderTime(reminderTime)) {
      return null
    }

    update.reminderTime = reminderTime
  }

  if ("measurementFields" in body) {
    const { measurementFields } = body

    if (
      !Array.isArray(measurementFields) ||
      !measurementFields.every(isOptionalMeasurementField)
    ) {
      return null
    }

    update.measurementFields = measurementFields
  }

  return update
}

/**
 * An IANA zone name Intl accepts, refusing UTC offsets like "+03:00" even where Intl takes them.
 * Kept as sent: the app compares it with the device's own spelling, which the Worker's ICU may canonicalize differently.
 */
function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || !/^[A-Za-z][\w+\-/]*$/.test(value)) {
    return false
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format()

    return true
  } catch {
    return false
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}
