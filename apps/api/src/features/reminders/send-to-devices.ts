import type { PushDevice } from "../../../../../contracts/push"
import { getVapidKeys } from "../../config"
import type { PushSubscriptionRepository } from "../../db/repositories/push-subscriptions"
import type { AppBindings } from "../../types"
import { sendWebPush, type WebPushResult } from "../push/web-push"

export type ReminderDeps = {
  log?: (entry: Record<string, unknown>) => void
  send?: (device: PushDevice, payload: string) => Promise<WebPushResult>
}

/** The defaults of a reminder job's logger and push sender. */
export function reminderDeps(
  env: AppBindings,
  deps: ReminderDeps,
): Required<ReminderDeps> {
  const vapid = getVapidKeys(env)

  return {
    log: deps.log ?? ((entry) => console.error(entry)),
    send:
      deps.send ?? ((device, payload) => sendWebPush(vapid, device, payload)),
  }
}

/** Pushes one payload to each device, dropping the subscriptions the push service reports gone. */
export async function sendToDevices({
  deps,
  devices,
  job,
  payload,
  subscriptions,
  userId,
}: {
  deps: Required<ReminderDeps>
  devices: PushDevice[]
  job: string
  payload: string
  subscriptions: PushSubscriptionRepository
  userId: string
}): Promise<void> {
  for (const device of devices) {
    const result = await deps.send(device, payload)

    if (result.status === "gone") {
      await subscriptions.deleteByEndpoint(device.endpoint)
    } else if (result.status === "failed") {
      deps.log({
        error: result.error,
        httpStatus: result.httpStatus,
        job,
        userId,
      })
    }
  }
}
