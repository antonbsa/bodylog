import type { UpdateProfileRequest } from "../../../../../contracts/auth"
import { translate } from "../../../../../domain/messages"
import { DEFAULT_REMINDER_TIME } from "../../../../../domain/reminder"
import {
  DEFAULT_WATER_CONTAINER_ML,
  DEFAULT_WATER_STOP_TIME,
  isValidWaterWindow,
  suggestedWaterTargetMl,
} from "../../../../../domain/water"
import type { User } from "../../db/repositories/users"
import type { RequestRepositories } from "../../http/request-repositories"
import { createValidationError } from "../../http/request-validation"

/**
 * Applies a profile update. Turning Water on fills a missing target, stop time and first container; with Water on, the stop time must fall after the reminder time.
 * Returns null when the user no longer exists.
 */
export async function updateProfile(
  repositories: RequestRepositories,
  user: User,
  update: UpdateProfileRequest,
): Promise<User | null> {
  const turningOn = update.waterEnabled === true
  const waterEnabled = update.waterEnabled ?? user.waterEnabled
  const stopTime =
    update.waterStopTime ??
    user.waterStopTime ??
    (turningOn ? DEFAULT_WATER_STOP_TIME : null)
  const reminderTime =
    (update.reminderTime === undefined
      ? user.reminderTime
      : update.reminderTime) ?? DEFAULT_REMINDER_TIME

  if (
    waterEnabled &&
    stopTime !== null &&
    !isValidWaterWindow(reminderTime, stopTime)
  ) {
    throw createValidationError("INVALID_WATER_WINDOW")
  }

  if (!turningOn) {
    return repositories.users.updateProfile(user.id, update)
  }

  const { waterContainers, measurements } = repositories

  // Turning on fills whatever is missing, so a target set while Water was off doesn't skip the stop time or the first container.
  if ((await waterContainers.count()) === 0) {
    await waterContainers.insert({
      capacityMl: DEFAULT_WATER_CONTAINER_ML,
      isDefault: true,
      name: translate(
        update.language ?? user.language,
        "water.defaultContainerName",
      ),
    })
  }

  return repositories.users.updateProfile(user.id, {
    ...update,
    waterStopTime: stopTime ?? undefined,
    waterTargetMl:
      update.waterTargetMl ??
      user.waterTargetMl ??
      suggestedWaterTargetMl(await measurements.latestWeightKg()),
  })
}
