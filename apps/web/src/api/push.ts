import type {
  DeletePushSubscriptionRequest,
  PushSubscriptionRequest,
  VapidPublicKeyResponse,
} from "../../../../contracts/push"
import { request } from "./client"

export async function getVapidPublicKey(): Promise<string> {
  const payload = await request<VapidPublicKeyResponse>(
    "/api/push/vapid-public-key",
    { method: "GET" },
    {
      action: "Verifique sua conexão e tente novamente.",
      message: "Não foi possível ativar o lembrete.",
    },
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
    {
      action: "Verifique sua conexão e tente novamente.",
      message: "Não foi possível ativar o lembrete.",
    },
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
    {
      action: "Verifique sua conexão e tente novamente.",
      message: "Não foi possível desativar o lembrete.",
    },
  )
}
