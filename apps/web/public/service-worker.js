// Push-only worker (ADR 0050): no fetch handler and no caching, so it never sits between the app and the network.

const REMINDER_TAG = "daily-reminder"
const DEFAULT_BODY = "Hora de registrar sua medição de hoje!"

// With nothing cached there is no old version to keep consistent, so a new worker takes over at once instead of waiting for every window to close.
self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener("push", (event) => {
  let data = null

  try {
    data = event.data ? event.data.json() : null
  } catch {
    // A malformed payload still shows the default reminder.
  }

  const title = typeof data?.title === "string" ? data.title : "BodyLog"
  const body = typeof data?.body === "string" ? data.body : DEFAULT_BODY

  // The fixed tag makes a new reminder replace the previous one.
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        badge: "/icons/icon-192.png",
        body,
        icon: "/icons/icon-192.png",
        tag: REMINDER_TAG,
      }),
      setPendingBadge(),
    ]),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  event.waitUntil(openRegistro())
})

/** Marks the app icon until the app sees today logged; a missing or failing Badging API must not drop the notification. */
async function setPendingBadge() {
  try {
    await self.navigator?.setAppBadge?.(1)
  } catch {
    // The badge is optional.
  }
}

/** Reuses an open app window when it can be navigated, else opens a new one. */
async function openRegistro() {
  const windows = await self.clients.matchAll({
    includeUncontrolled: true,
    type: "window",
  })

  for (const client of windows) {
    try {
      await client.navigate("/registro")
      await client.focus()

      return
    } catch {
      // An uncontrolled window can't be navigated; try the next one, then open a new window.
    }
  }

  await self.clients.openWindow("/registro")
}
