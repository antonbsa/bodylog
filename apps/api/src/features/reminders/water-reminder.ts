import { DEFAULT_REMINDER_TIME } from "../../../../../domain/reminder"
import {
  isWaterCheckDue,
  toMinutes,
  WATER_CHECK_INTERVAL_MINUTES,
  waterPace,
} from "../../../../../domain/water"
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
 * At each water check of an account that is behind pace, notifies its devices (ADR 0064).
 * Checks come from the settings and today's logs as they are now, so nothing about past sends is stored.
 */
export async function runWaterReminder(
  env: AppBindings,
  now: Date,
  deps: ReminderDeps = {},
): Promise<void> {
  if (now.getUTCMinutes() % WATER_CHECK_INTERVAL_MINUTES !== 0) {
    return
  }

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

    // Outside the window there is no check, so the logs aren't read.
    if (
      nowMinutes < toMinutes(window.startTime) ||
      nowMinutes >= toMinutes(window.stopTime)
    ) {
      return
    }

    const { lastLoggedAt, totalMl } = await new WaterLogRepository(
      env.DB,
      candidate.userId,
    ).summaryByDate(userToday(candidate.timeZone, now))
    const lastLogMinutes =
      lastLoggedAt === null
        ? null
        : localMinuteOfDay(candidate.timeZone, new Date(lastLoggedAt))

    if (!isWaterCheckDue({ ...window, lastLogMinutes, nowMinutes, totalMl })) {
      return
    }

    const pace = waterPace({ ...window, nowMinutes, totalMl })

    if (pace.state !== "behind") {
      return
    }

    await sendToDevices({
      deps: resolved,
      devices: candidate.devices,
      job: JOB,
      payload: waterNotificationPayload({
        containerMl: candidate.defaultContainerMl,
        containerName: candidate.defaultContainerName,
        language: candidate.language,
        shortfallMl: pace.shortfallMl,
      }),
      subscriptions,
      userId: candidate.userId,
    })
  }
}
