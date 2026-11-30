/** Response of `GET /api/push/vapid-public-key`. */
export type VapidPublicKeyResponse = {
  /** The VAPID application server key, base64url. */
  publicKey: string
}

/** Body of `POST /api/push-subscriptions`: the shape of `PushSubscription.toJSON()`. */
export type PushSubscriptionRequest = {
  endpoint: string
  keys: {
    auth: string
    p256dh: string
  }
}

/** One device's delivery details, the flat form of a stored subscription. */
export type PushDevice = {
  endpoint: string
  p256dh: string
  auth: string
}

/** Body of `DELETE /api/push-subscriptions`. */
export type DeletePushSubscriptionRequest = {
  endpoint: string
}
