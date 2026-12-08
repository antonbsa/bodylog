import { NotFoundError, ValidationError } from "../../../../infra/errors"
import {
  API_TOKEN_NAME_MAX_LENGTH,
  normalizeApiTokenName,
} from "../../../../domain/api-token"
import { isJointKey, isJointPainLevel } from "../../../../domain/joints"
import {
  isWithinHeightLimit,
  isWithinMeasurementLimit,
  normalizeNotes,
} from "../../../../domain/measurement"
import { isOptionalMeasurementField } from "../../../../domain/measurement-fields"
import { isDateOnly } from "../../../../domain/date"
import { isReminderTime } from "../../../../domain/reminder"
import type { UpdateProfileRequest } from "../../../../types/auth"
import type {
  JointPain,
  MeasurementInput,
} from "../../../../types/measurements"
import type { PushSubscriptionRequest } from "../../../../types/push"

type ErrorDetails = {
  action: string
  message: string
}

type MeasurementInputResult =
  | {
      measurement: MeasurementInput
      valid: true
    }
  | {
      code: "INVALID_MEASUREMENT_INPUT"
      valid: false
    }

type MeasurementListQueryResult =
  | {
      query: {
        from?: string
        limit?: number
        offset?: number
        to?: string
      }
      valid: true
    }
  | {
      code: "INVALID_MEASUREMENTS_QUERY"
      valid: false
    }

type ValidationErrorCode =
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

export function parseMeasurementInput(body: unknown): MeasurementInputResult {
  const invalid = { code: "INVALID_MEASUREMENT_INPUT", valid: false } as const

  if (!isRecord(body) || !isFiniteNumber(body.weightKg)) {
    return invalid
  }

  const bodyFatPercentage = parseOptionalFiniteNumber(body.bodyFatPercentage)
  const musclePercentage = parseOptionalFiniteNumber(body.musclePercentage)
  const restingMetabolismKcal = parseOptionalFiniteNumber(
    body.restingMetabolismKcal,
  )
  const waistCm = parseOptionalFiniteNumber(body.waistCm)
  const sleepHours = parseOptionalFiniteNumber(body.sleepHours)
  const disposition = parseOptionalFiniteNumber(body.disposition)
  const energy = parseOptionalFiniteNumber(body.energy)
  const alcohol = parseOptionalFiniteNumber(body.alcohol)
  const offProtocol = parseOptionalFlag(body.offProtocol)
  const sick = parseOptionalFlag(body.sick)
  const jointPain = parseJointPain(body.jointPain)
  const notes = parseOptionalNotes(body.notes)

  if (
    bodyFatPercentage === undefined ||
    musclePercentage === undefined ||
    restingMetabolismKcal === undefined ||
    waistCm === undefined ||
    sleepHours === undefined ||
    disposition === undefined ||
    energy === undefined ||
    alcohol === undefined ||
    offProtocol === undefined ||
    sick === undefined ||
    jointPain === undefined ||
    notes === undefined
  ) {
    return invalid
  }

  const limitedValues = {
    weightKg: body.weightKg,
    bodyFatPercentage,
    musclePercentage,
    restingMetabolismKcal,
    waistCm,
    sleepHours,
    disposition,
    energy,
    alcohol,
  }
  const isOutOfLimits = Object.entries(limitedValues).some(
    ([field, value]) =>
      value !== null &&
      !isWithinMeasurementLimit(field as keyof typeof limitedValues, value),
  )

  if (isOutOfLimits) {
    return invalid
  }

  return {
    measurement: {
      bodyFatPercentage,
      musclePercentage,
      restingMetabolismKcal,
      waistCm,
      sleepHours,
      disposition,
      energy,
      alcohol,
      offProtocol,
      sick,
      jointPain,
      notes,
      weightKg: body.weightKg,
    },
    valid: true,
  }
}

/** The recorded joints of a `jointPain` map; undefined when it isn't a map of catalog joints to levels 0–5 or null. */
function parseJointPain(value: unknown): JointPain | undefined {
  if (value === undefined || value === null) {
    return {}
  }

  if (!isRecord(value) || Array.isArray(value)) {
    return undefined
  }

  const jointPain: JointPain = {}

  for (const [joint, level] of Object.entries(value)) {
    if (!isJointKey(joint) || (level !== null && !isJointPainLevel(level))) {
      return undefined
    }

    if (level !== null) {
      jointPain[joint] = level
    }
  }

  return jointPain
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
      !("measurementFields" in body) &&
      !("trackedJoints" in body))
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

  if ("trackedJoints" in body) {
    const { trackedJoints } = body

    if (!Array.isArray(trackedJoints) || !trackedJoints.every(isJointKey)) {
      return null
    }

    update.trackedJoints = trackedJoints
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

export function parseMeasurementListQuery(
  query: Record<string, string>,
): MeasurementListQueryResult {
  const from = query.from
  const to = query.to
  const limit = parseOptionalNonNegativeInteger(query.limit, {
    max: 100,
    min: 1,
  })
  const offset = parseOptionalNonNegativeInteger(query.offset, {
    max: 10000,
    min: 0,
  })

  if (
    (from !== undefined && !isDateOnly(from)) ||
    (to !== undefined && !isDateOnly(to)) ||
    limit === null ||
    offset === null
  ) {
    return {
      code: "INVALID_MEASUREMENTS_QUERY",
      valid: false,
    }
  }

  return {
    query: {
      ...(from === undefined ? {} : { from }),
      ...(limit === undefined ? {} : { limit }),
      ...(offset === undefined ? {} : { offset }),
      ...(to === undefined ? {} : { to }),
    },
    valid: true,
  }
}

function parseOptionalNonNegativeInteger(
  value: string | undefined,
  options: {
    max: number
    min: number
  },
): number | null | undefined {
  if (value === undefined) {
    return undefined
  }

  if (!/^\d+$/.test(value)) {
    return null
  }

  const parsedValue = Number(value)

  return parsedValue >= options.min && parsedValue <= options.max
    ? parsedValue
    : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function parseOptionalFiniteNumber(value: unknown): number | null | undefined {
  if (value === null || value === undefined) {
    return null
  }

  if (!isFiniteNumber(value)) {
    return undefined
  }

  return value
}

/** A flag is true or unset: false and null both mean unset, and any other type is invalid (undefined). */
function parseOptionalFlag(value: unknown): true | null | undefined {
  if (value === true) {
    return true
  }

  return value === false || value === null || value === undefined
    ? null
    : undefined
}

function parseOptionalNotes(value: unknown): string | null | undefined {
  if (value === null || value === undefined) {
    return null
  }

  return typeof value === "string" ? normalizeNotes(value) : undefined
}
