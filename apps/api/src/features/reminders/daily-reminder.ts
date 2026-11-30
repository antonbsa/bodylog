import { getVapidKeys } from "../../config"
import { MeasurementRepository } from "../../db/repositories/measurements"
import {
  type ReminderCandidate,
  PushSubscriptionRepository,
} from "../../db/repositories/push-subscriptions"
import { DEFAULT_TIME_ZONE } from "../../http/user-settings"
import type { AppBindings } from "../../types"
import { getCurrentDateOnly } from "../dashboard/weekly-dashboard-service"
import {
  sendWebPush,
  type PushDevice,
  type WebPushResult,
} from "../push/web-push"
import { isReminderDue } from "./due"

const PAYLOAD = JSON.stringify({
  body: "Hora de registrar sua medição de hoje.",
  title: "BodyLog",
})

type Deps = {
  log?: (entry: Record<string, unknown>) => void
  send?: (device: PushDevice, payload: string) => Promise<WebPushResult>
}

/** Sends the daily reminder to every device of each user whose reminder time is now and who hasn't logged their local date. */
export async function runDailyReminder(
  env: AppBindings,
  now: Date,
  deps: Deps = {},
): Promise<void> {
  const vapid = getVapidKeys(env)
  const log = deps.log ?? ((entry) => console.error(entry))
  const send =
    deps.send ?? ((device, payload) => sendWebPush(vapid, device, payload))
  const subscriptions = new PushSubscriptionRepository(env.DB)

  for (const candidate of await subscriptions.listReminderCandidates()) {
    // One user's failure never stops the others.
    try {
      await remindUser(candidate)
    } catch (error) {
      log({
        error: error instanceof Error ? error.message : String(error),
        job: "daily-reminder",
        userId: candidate.userId,
      })
    }
  }

  async function remindUser(candidate: ReminderCandidate) {
    if (!isReminderDue(candidate.timeZone, candidate.reminderTime, now)) {
      return
    }

    const localDate = getCurrentDateOnly(
      candidate.timeZone ?? DEFAULT_TIME_ZONE,
      now,
    )

    if (
      await new MeasurementRepository(env.DB, candidate.userId).getByDate(
        localDate,
      )
    ) {
      return
    }

    for (const device of candidate.devices) {
      const result = await send(device, PAYLOAD)

      if (result.status === "gone") {
        await subscriptions.deleteByEndpoint(device.endpoint)
      } else if (result.status === "failed") {
        log({
          error: result.error,
          httpStatus: result.httpStatus,
          job: "daily-reminder",
          userId: candidate.userId,
        })
      }
    }
  }
}
