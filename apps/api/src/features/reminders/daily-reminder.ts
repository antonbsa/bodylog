import { translate } from "../../../../../domain/messages"
import { MeasurementRepository } from "../../db/repositories/measurements"
import {
  type ReminderCandidate,
  PushSubscriptionRepository,
} from "../../db/repositories/push-subscriptions"
import { describeError } from "../../db/describe-error"
import { userToday } from "../../http/user-settings"
import type { AppBindings } from "../../types"
import { isReminderDue } from "./due"
import {
  type ReminderDeps,
  reminderDeps,
  sendToDevices,
} from "./send-to-devices"

/** Sends the daily reminder to every device of each user whose reminder time is now and who hasn't logged their local date. */
export async function runDailyReminder(
  env: AppBindings,
  now: Date,
  deps: ReminderDeps = {},
): Promise<void> {
  const resolved = reminderDeps(env, deps)
  const subscriptions = new PushSubscriptionRepository(env.DB)

  for (const candidate of await subscriptions.listReminderCandidates()) {
    // One user's failure never stops the others.
    try {
      await remindUser(candidate)
    } catch (error) {
      resolved.log({
        error: describeError(error),
        job: "daily-reminder",
        userId: candidate.userId,
      })
    }
  }

  async function remindUser(candidate: ReminderCandidate) {
    if (!isReminderDue(candidate.timeZone, candidate.reminderTime, now)) {
      return
    }

    const localDate = userToday(candidate.timeZone, now)

    if (
      await new MeasurementRepository(env.DB, candidate.userId).getByDate(
        localDate,
      )
    ) {
      return
    }

    await sendToDevices({
      deps: resolved,
      devices: candidate.devices,
      job: "daily-reminder",
      payload: JSON.stringify({
        body: translate(candidate.language, "notification.daily.body"),
        title: "Weekilo",
      }),
      subscriptions,
      userId: candidate.userId,
    })
  }
}
