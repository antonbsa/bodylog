import {
  WaterLogInput,
  type WaterLog,
  type WaterTodayResponse,
} from "../../../../../contracts/water"
import {
  WATER_LOG_MAX_AGE_DAYS,
  WATER_LOG_MAX_AHEAD_MINUTES,
} from "../../../../../domain/water"
import type { User } from "../../db/repositories/users"
import type { WaterLogRepository } from "../../db/repositories/water-logs"
import {
  createNotFoundError,
  createValidationError,
  parseInput,
} from "../../http/request-validation"
import {
  getCurrentDateOnly,
  resolveTimeZone,
  userToday,
} from "../../http/user-settings"

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS
const LOG_ID_PATTERN = /^[\w-]{1,64}$/

/** Idempotent: the first write of an id decides its amount, time and local date, and replays return that log. */
export async function putWaterLog(
  repository: WaterLogRepository,
  user: User,
  id: string,
  body: unknown,
  now = new Date(),
): Promise<WaterLog> {
  if (!LOG_ID_PATTERN.test(id)) {
    throw createValidationError("INVALID_WATER_LOG")
  }

  const input = parseInput(WaterLogInput, body, "INVALID_WATER_LOG")
  const loggedAt = new Date(input.loggedAt)
  const offset = loggedAt.getTime() - now.getTime()

  if (
    offset < -WATER_LOG_MAX_AGE_DAYS * DAY_MS ||
    offset > WATER_LOG_MAX_AHEAD_MINUTES * MINUTE_MS
  ) {
    throw createValidationError("WATER_LOG_TIME_OUT_OF_RANGE")
  }

  return repository.putOnce({
    id,
    amountMl: input.amountMl,
    loggedAt: loggedAt.toISOString(),
    date: getCurrentDateOnly(resolveTimeZone(user.timeZone), loggedAt),
  })
}

export async function deleteWaterLog(
  repository: WaterLogRepository,
  id: string,
): Promise<void> {
  if (!(await repository.delete(id))) {
    throw createNotFoundError("WATER_LOG_NOT_FOUND")
  }
}

export async function readToday(
  repository: WaterLogRepository,
  user: User,
): Promise<WaterTodayResponse> {
  const date = userToday(user.timeZone)
  const logs = await repository.listByDate(date)

  return {
    date,
    logs,
    totalMl: logs.reduce((total, log) => total + log.amountMl, 0),
  }
}
