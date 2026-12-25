import * as z from "zod"

/** Response of `GET /api/push/vapid-public-key`. */
export const VapidPublicKeyResponse = z.strictObject({
  /** The VAPID application server key, base64url. */
  publicKey: z.string(),
})
export type VapidPublicKeyResponse = z.infer<typeof VapidPublicKeyResponse>

/** Push services the browsers we support deliver through: FCM (Chrome), Mozilla autopush (Firefox), Apple (Safari) and WNS (Edge). */
const PUSH_SERVICE_HOSTS = [
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "push.apple.com",
  "notify.windows.com",
]

/** A subscription endpoint can be any https URL, so a stored one is only ever sent to a known push service. */
function isKnownPushService(value: string): boolean {
  try {
    const { hostname } = new URL(value)

    return (
      isHttps(value) &&
      PUSH_SERVICE_HOSTS.some(
        (host) => hostname === host || hostname.endsWith(`.${host}`),
      )
    )
  } catch {
    return false
  }
}

function isHttps(value: string): boolean {
  try {
    return new URL(value).protocol === "https:"
  } catch {
    return false
  }
}

/** A known push service's endpoint; real ones stay under 1 KB. */
const PushEndpoint = z.string().max(2048).refine(isKnownPushService)

/** Deleting matches by string, so a row stored on any host stays removable. */
const StoredPushEndpoint = z.string().max(2048).refine(isHttps)

const PushKey = z.string().min(1).max(256)

/** Body of `POST /api/push-subscriptions`: the shape of `PushSubscription.toJSON()`, plus the notifications to turn on or off for the device. */
export const PushSubscriptionRequest = z.object({
  endpoint: PushEndpoint,
  keys: z.object({
    auth: PushKey,
    p256dh: PushKey,
  }),
  // An absent flag keeps the stored one. A new device that names none gets the daily reminder.
  dailyReminder: z.boolean().optional(),
  waterReminder: z.boolean().optional(),
  weeklySummary: z.boolean().optional(),
})
export type PushSubscriptionRequest = z.infer<typeof PushSubscriptionRequest>

/** Response of `POST /api/push-subscriptions`: the notifications now on for the device; with all of them off it is no longer stored. */
export const PushSubscriptionResponse = z.strictObject({
  dailyReminder: z.boolean(),
  waterReminder: z.boolean(),
  weeklySummary: z.boolean(),
})
export type PushSubscriptionResponse = z.infer<typeof PushSubscriptionResponse>

/** One device's delivery details, the flat form of a stored subscription. */
export const PushDevice = z.strictObject({
  endpoint: z.string(),
  p256dh: z.string(),
  auth: z.string(),
})
export type PushDevice = z.infer<typeof PushDevice>

/** Body of `DELETE /api/push-subscriptions`. */
export const DeletePushSubscriptionRequest = z.object({
  endpoint: StoredPushEndpoint,
})
export type DeletePushSubscriptionRequest = z.infer<
  typeof DeletePushSubscriptionRequest
>
