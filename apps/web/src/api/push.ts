import { throwApiError } from "../../../../infra/errors"
import type {
  DeletePushSubscriptionRequest,
  PushSubscriptionRequest,
  VapidPublicKeyResponse,
} from "../../../../contracts/push"
import { api } from "./client"

export async function getVapidPublicKey(): Promise<string> {
  const response = await api("/api/push/vapid-public-key", { method: "GET" })

  if (!response.ok) {
    await throwApiError(response, {
      action: "Verifique sua conexão e tente novamente.",
      message: "Não foi possível ativar o lembrete.",
    })
  }

  return ((await response.json()) as VapidPublicKeyResponse).publicKey
}

export async function savePushSubscription(
  subscription: PushSubscriptionRequest,
): Promise<void> {
  const response = await api("/api/push-subscriptions", {
    body: JSON.stringify(subscription),
    headers: { "content-type": "application/json" },
    method: "POST",
  })

  if (!response.ok) {
    await throwApiError(response, {
      action: "Verifique sua conexão e tente novamente.",
      message: "Não foi possível ativar o lembrete.",
    })
  }
}

export async function deletePushSubscription(
  request: DeletePushSubscriptionRequest,
): Promise<void> {
  const response = await api("/api/push-subscriptions", {
    body: JSON.stringify(request),
    headers: { "content-type": "application/json" },
    method: "DELETE",
  })

  if (!response.ok) {
    await throwApiError(response, {
      action: "Verifique sua conexão e tente novamente.",
      message: "Não foi possível desativar o lembrete.",
    })
  }
}
