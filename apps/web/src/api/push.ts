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
  const flags = [
    subscription.dailyReminder,
    subscription.waterReminder,
    subscription.weeklySummary,
  ]

  return request<PushSubscriptionResponse>(
    "/api/push-subscriptions",
    {
      json: subscription,
      method: "POST",
    },
    flags.includes(false) && !flags.includes(true)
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
      json: subscription,
      method: "DELETE",
    },
    "DISABLE_REMINDER_FAILED",
  )
}
