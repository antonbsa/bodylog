/** The parts of `window` the reminder needs: Web Push works only where all three exist. */
type PushScope = {
  Notification?: unknown
  PushManager?: unknown
  navigator?: { serviceWorker?: unknown }
}

export function isPushSupported(scope: PushScope): boolean {
  return Boolean(
    scope.navigator?.serviceWorker && scope.PushManager && scope.Notification,
  )
}

/** The base64url VAPID public key as the bytes `pushManager.subscribe` takes as `applicationServerKey`. */
export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/")
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="))

  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}
