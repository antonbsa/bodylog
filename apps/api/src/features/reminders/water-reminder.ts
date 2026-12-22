import { DEFAULT_REMINDER_TIME } from "../../../../../domain/reminder"
import { waterChecks, waterPace } from "../../../../../domain/water"
import {
  PushSubscriptionRepository,
  type WaterReminderCandidate,
} from "../../db/repositories/push-subscriptions"
import { WaterLogRepository } from "../../db/repositories/water-logs"
import { describeError } from "../../db/describe-error"
import { userToday } from "../../http/user-settings"
import type { AppBindings } from "../../types"
import { localMinuteOfDay } from "./due"
import {
  type ReminderDeps,
  reminderDeps,
  sendToDevices,
} from "./send-to-devices"
import { waterNotificationPayload } from "./water-notification"

const JOB = "water-reminder"

/**
 * At each water check of an account, notifies its devices that are behind pace by at least half the default container (ADR 0064).
 * Checks come from the settings as they are now, so nothing about past sends is stored.
 */
export async function runWaterReminder(
  env: AppBindings,
  now: Date,
  deps: ReminderDeps = {},
): Promise<void> {
  const resolved = reminderDeps(env, deps)
  const subscriptions = new PushSubscriptionRepository(env.DB)

  for (const candidate of await subscriptions.listWaterReminderCandidates()) {
    // One user's failure never stops the others.
    try {
      await remindUser(candidate)
    } catch (error) {
      resolved.log({
        error: describeError(error),
        job: JOB,
        userId: candidate.userId,
      })
    }
  }

  async function remindUser(candidate: WaterReminderCandidate) {
    const window = {
      defaultContainerMl: candidate.defaultContainerMl,
      startTime: candidate.reminderTime ?? DEFAULT_REMINDER_TIME,
      stopTime: candidate.stopTime,
      targetMl: candidate.targetMl,
    }
    const nowMinutes = localMinuteOfDay(candidate.timeZone, now)

    if (!waterChecks(window).includes(nowMinutes)) {
      return
    }

    const totalMl = await new WaterLogRepository(
      env.DB,
      candidate.userId,
    ).totalByDate(userToday(candidate.timeZone, now))
    const pace = waterPace({ ...window, nowMinutes, totalMl })

    if (
      pace.state !== "behind" ||
      pace.expectedMl - totalMl < candidate.defaultContainerMl / 2
    ) {
      return
    }

    await sendToDevices({
      deps: resolved,
      devices: candidate.devices,
      job: JOB,
      payload: waterNotificationPayload(
        candidate.language,
        pace.shortfallMl,
        pace.shortfallContainers,
      ),
      subscriptions,
      userId: candidate.userId,
    })
  }
}
