import type { Context } from "hono"
import type * as z from "zod"

import type { ErrorCode, ErrorParams } from "../../../../contracts/http"
import type { GoalValidation } from "../../../../domain/goal"
import { NotFoundError, ValidationError } from "../../../../infra/errors"
import { API_TOKEN_NAME_MAX_LENGTH } from "../../../../domain/api-token"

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
  return new ValidationError({
    ...VALIDATION_ERROR_DETAILS[code],
    code,
    params:
      code === "INVALID_API_TOKEN_NAME"
        ? { max: API_TOKEN_NAME_MAX_LENGTH }
        : undefined,
  })
}

export function createNotFoundError(code: NotFoundErrorCode): NotFoundError {
  return new NotFoundError({ ...NOT_FOUND_ERROR_DETAILS[code], code })
}

/** A goal the domain rules refuse; `message` is the domain's own pt-BR text. */
export function createGoalValidationError(
  failure: Extract<GoalValidation, { ok: false }>,
): ValidationError {
  return new ValidationError({
    action: "Revise os dados da meta e tente novamente.",
    code: failure.code,
    message: failure.message,
    params: failure.params,
  })
}

/** The goal start date the request carries is unusable (not a date, or in the future). */
export function createGoalStartDateError(): ValidationError {
  return new ValidationError({
    action: "Revise os dados da meta e tente novamente.",
    code: "INVALID_GOAL_START_DATE",
    message: "Informe uma data de início válida, que não seja no futuro.",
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
    action: details.action ?? "Revise o arquivo CSV e tente novamente.",
  })
}

export function createCsvInvalidRowsError(
  invalidRows: number,
): ValidationError {
  return new ValidationError({
    action: "Corrija o arquivo ou pule as linhas inválidas na importação.",
    code: "CSV_INVALID_ROWS",
    message:
      invalidRows === 1
        ? "O arquivo tem 1 linha inválida. Nenhuma medida foi importada."
        : `O arquivo tem ${invalidRows} linhas inválidas. Nenhuma medida foi importada.`,
    params: { count: invalidRows },
  })
}

export function createApiTokenLimitError(maxTokens: number): ValidationError {
  return new ValidationError({
    action: "Revogue um token para criar outro.",
    code: "API_TOKEN_LIMIT_REACHED",
    message: `Você já tem ${maxTokens} tokens.`,
    params: { max: maxTokens },
  })
}
