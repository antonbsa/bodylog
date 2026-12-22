import type {
  DeletePushSubscriptionRequest,
  PushSubscriptionRequest,
  PushSubscriptionResponse,
  VapidPublicKeyResponse,
} from "@contracts/push"
import { request } from "@/api/client"

export async function getVapidPublicKey(): Promise<string> {
  const payload = await request<VapidPublicKeyResponse>(
    "/api/push/vapid-public-key",
    { method: "GET" },
    "ENABLE_REMINDER_FAILED",
  )

  return payload.publicKey
}

export async function savePushSubscription(
  subscription: PushSubscriptionRequest,
): Promise<PushSubscriptionResponse> {
  const turningOff =
    subscription.dailyReminder === false || subscription.waterReminder === false
  const turningOn =
    subscription.dailyReminder === true || subscription.waterReminder === true

  return request<PushSubscriptionResponse>(
    "/api/push-subscriptions",
    {
      body: JSON.stringify(subscription),
      headers: { "content-type": "application/json" },
      method: "POST",
    },
    turningOff && !turningOn
      ? "DISABLE_REMINDER_FAILED"
      : "ENABLE_REMINDER_FAILED",
  )
}

export async function deletePushSubscription(
  subscription: DeletePushSubscriptionRequest,
): Promise<void> {
  await request<unknown>(
    "/api/push-subscriptions",
    {
      body: JSON.stringify(subscription),
      headers: { "content-type": "application/json" },
      method: "DELETE",
    },
    "DISABLE_REMINDER_FAILED",
  )
}
