import type { UpdateProfileRequest } from "../../../../../contracts/auth"
import { DEFAULT_REMINDER_TIME } from "../../../../../domain/reminder"
import {
  DEFAULT_WATER_CONTAINER_ML,
  DEFAULT_WATER_CONTAINER_NAMES,
  DEFAULT_WATER_STOP_TIME,
  suggestedWaterTargetMl,
} from "../../../../../domain/water"
import type { User } from "../../db/repositories/users"
import type { RequestRepositories } from "../../http/request-repositories"
import { createValidationError } from "../../http/request-validation"

/**
 * Applies a profile update. Turning Water on for the first time fills its target, stop time and first container; with Water on, the stop time must fall after the reminder time.
 * Returns null when the user no longer exists.
 */
export async function updateProfile(
  repositories: RequestRepositories,
  user: User,
  update: UpdateProfileRequest,
): Promise<User | null> {
  const firstTurnOn =
    update.waterEnabled === true && user.waterTargetMl === null
  const waterEnabled = update.waterEnabled ?? user.waterEnabled
  const stopTime =
    update.waterStopTime ??
    user.waterStopTime ??
    (firstTurnOn ? DEFAULT_WATER_STOP_TIME : null)
  const reminderTime =
    (update.reminderTime === undefined
      ? user.reminderTime
      : update.reminderTime) ?? DEFAULT_REMINDER_TIME

  // "HH:MM" strings compare in time order.
  if (waterEnabled && stopTime !== null && stopTime <= reminderTime) {
    throw createValidationError("INVALID_WATER_WINDOW")
  }

  if (!firstTurnOn) {
    return repositories.users.updateProfile(user.id, update)
  }

  const { waterContainers, measurements } = repositories
  // The containers survive a failed update below, so a retry finds them and doesn't add a second.
  if ((await waterContainers.count()) === 0) {
    await waterContainers.insert({
      capacityMl: DEFAULT_WATER_CONTAINER_ML,
      isDefault: true,
      name: DEFAULT_WATER_CONTAINER_NAMES[update.language ?? user.language],
    })
  }

  return repositories.users.updateProfile(user.id, {
    ...update,
    waterStopTime: stopTime ?? undefined,
    waterTargetMl:
      update.waterTargetMl ??
      suggestedWaterTargetMl(await measurements.latestWeightKg()),
  })
}
