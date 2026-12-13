import type {
  ErrorCode,
  ErrorParams,
  ErrorStatusCode,
  SerializedAppError,
} from "../contracts/http"

/** An error body as a client reads it: `code` stays a plain string so a code newer than the client still parses. */
export type ApiErrorBody = Omit<SerializedAppError, "code"> & {
  code: string
}

type AppErrorOptions = {
  action?: string
  cause?: unknown
  code?: ErrorCode
  message?: string
  params?: ErrorParams
}

type AppErrorDefaults = {
  action: string
  code: ErrorCode
  message: string
  name: string
  statusCode: ErrorStatusCode
}

export class AppError extends Error {
  readonly action: string
  readonly code: ErrorCode
  readonly params?: ErrorParams
  readonly statusCode: ErrorStatusCode

  constructor(defaults: AppErrorDefaults, options: AppErrorOptions = {}) {
    super(options.message ?? defaults.message, {
      cause: options.cause,
    })
    this.name = defaults.name
    this.action = options.action ?? defaults.action
    this.code = options.code ?? defaults.code
    this.params = options.params
    this.statusCode = defaults.statusCode
  }

  toJSON(): SerializedAppError {
    return {
      action: this.action,
      code: this.code,
      message: this.message,
      name: this.name,
      ...(this.params && { params: this.params }),
      statusCode: this.statusCode,
    }
  }
}

export class InternalServerError extends AppError {
  constructor(options: AppErrorOptions = {}) {
    super(
      {
        action: "Tente novamente. Se o problema continuar, revise os logs.",
        code: "INTERNAL_ERROR",
        message: "Erro interno inesperado.",
        name: "InternalServerError",
        statusCode: 500,
      },
      options,
    )
  }
}

export class ServiceError extends AppError {
  constructor(options: AppErrorOptions = {}) {
    super(
      {
        action: "Verifique se o serviço está disponível e tente novamente.",
        code: "SERVICE_UNAVAILABLE",
        message: "Serviço indisponível no momento.",
        name: "ServiceError",
        statusCode: 503,
      },
      options,
    )
  }
}

export class MethodNotAllowedError extends AppError {
  constructor(options: AppErrorOptions = {}) {
    super(
      {
        action: "Verifique se o método HTTP usado é compatível com a rota.",
        code: "METHOD_NOT_ALLOWED",
        message: "Método não permitido para este endpoint.",
        name: "MethodNotAllowedError",
        statusCode: 405,
      },
      options,
    )
  }
}

export class ValidationError extends AppError {
  constructor(options: AppErrorOptions = {}) {
    super(
      {
        action: "Revise os dados enviados e tente novamente.",
        code: "VALIDATION_FAILED",
        message: "Dados inválidos.",
        name: "ValidationError",
        statusCode: 400,
      },
      options,
    )
  }
}

export class UnauthorizedError extends AppError {
  constructor(options: AppErrorOptions = {}) {
    super(
      {
        action: "Entre novamente para continuar.",
        code: "SESSION_INVALID",
        message: "Sessão inválida ou expirada.",
        name: "UnauthorizedError",
        statusCode: 401,
      },
      options,
    )
  }
}

export class NotFoundError extends AppError {
  constructor(options: AppErrorOptions = {}) {
    super(
      {
        action: "Verifique o identificador e tente novamente.",
        code: "RESOURCE_NOT_FOUND",
        message: "Recurso não encontrado.",
        name: "NotFoundError",
        statusCode: 404,
      },
      options,
    )
  }
}

export class ApiError extends Error {
  readonly action: string
  readonly code: string
  readonly params?: ErrorParams
  readonly statusCode: number

  constructor(readonly details: ApiErrorBody) {
    super(details.message)
    this.name = details.name
    this.action = details.action
    this.code = details.code
    this.params = details.params
    this.statusCode = details.statusCode
  }
}

export function isUnauthorizedError(error: unknown): error is ApiError {
  return error instanceof ApiError && error.statusCode === 401
}

export function isSerializedAppError(value: unknown): value is ApiErrorBody {
  if (!value || typeof value !== "object") {
    return false
  }

  const candidate = value as Partial<ApiErrorBody>

  return (
    typeof candidate.action === "string" &&
    typeof candidate.code === "string" &&
    typeof candidate.message === "string" &&
    typeof candidate.name === "string" &&
    (candidate.params === undefined ||
      (typeof candidate.params === "object" && candidate.params !== null)) &&
    isErrorStatusCode(candidate.statusCode)
  )
}

/** The error the server sent, or one carrying `fallbackCode` (a web-only code) when the body isn't a structured error. */
export async function parseApiError(
  response: Response,
  fallbackCode: string,
): Promise<ApiError> {
  const payload = await response.json().catch(() => null)

  if (isSerializedAppError(payload)) {
    return new ApiError(payload)
  }

  return createFallbackApiError(fallbackCode)
}

/** An error with no server body behind it; the web resolves its text from `code`. */
export function createFallbackApiError(code: string): ApiError {
  return new ApiError({
    action: "",
    code,
    message: code,
    name: "InternalServerError",
    statusCode: 500,
  })
}

export async function throwApiError(
  response: Response,
  fallbackCode: string,
): Promise<never> {
  throw await parseApiError(response, fallbackCode)
}

function isErrorStatusCode(value: unknown): value is ErrorStatusCode {
  return (
    value === 400 ||
    value === 401 ||
    value === 404 ||
    value === 405 ||
    value === 500 ||
    value === 503
  )
}
