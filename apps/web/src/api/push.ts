import type {
  DeletePushSubscriptionRequest,
  PushSubscriptionRequest,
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
): Promise<void> {
  await request<unknown>(
    "/api/push-subscriptions",
    {
      body: JSON.stringify(subscription),
      headers: { "content-type": "application/json" },
      method: "POST",
    },
    "ENABLE_REMINDER_FAILED",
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
