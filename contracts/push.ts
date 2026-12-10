import * as z from "zod"

/** Response of `GET /api/push/vapid-public-key`. */
export const VapidPublicKeyResponse = z.strictObject({
  /** The VAPID application server key, base64url. */
  publicKey: z.string(),
})
export type VapidPublicKeyResponse = z.infer<typeof VapidPublicKeyResponse>

/** Body of `POST /api/push-subscriptions`: the shape of `PushSubscription.toJSON()`. */
export const PushSubscriptionRequest = z.strictObject({
  endpoint: z.string(),
  keys: z.strictObject({
    auth: z.string(),
    p256dh: z.string(),
  }),
})
export type PushSubscriptionRequest = z.infer<typeof PushSubscriptionRequest>

/** One device's delivery details, the flat form of a stored subscription. */
export const PushDevice = z.strictObject({
  endpoint: z.string(),
  p256dh: z.string(),
  auth: z.string(),
})
export type PushDevice = z.infer<typeof PushDevice>

/** Body of `DELETE /api/push-subscriptions`. */
export const DeletePushSubscriptionRequest = z.strictObject({
  endpoint: z.string(),
})
export type DeletePushSubscriptionRequest = z.infer<
  typeof DeletePushSubscriptionRequest
>
