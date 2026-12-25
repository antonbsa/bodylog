/// <reference lib="webworker" />
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from "workbox-precaching"
import { NavigationRoute, registerRoute } from "workbox-routing"

import { resolveLanguage } from "@domain/language"
import { DAILY_REMINDER_FALLBACK_BODY } from "@domain/reminder"

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<string | { revision: string | null; url: string }>
}

const REMINDER_TAG = "daily-reminder"
const WATER_TAG = "water-reminder"
const WEEKLY_TAG = "weekly-summary"

// Everything the Worker answers itself (API, MCP, the import format) must reach the network, never the app shell.
const SERVER_PATHS = [/^\/api\//, /^\/mcp/, /^\/import-format\.md$/]

// The build lists every hashed asset here; a new deploy changes the list, so the browser installs a new worker.
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
registerRoute(
  new NavigationRoute(createHandlerBoundToURL("/index.html"), {
    denylist: SERVER_PATHS,
  }),
)

// A new worker takes over at once; the app reloads itself once it is safe (ADR 0063).
self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener("push", (event) => {
  let data: { body?: unknown; title?: unknown; type?: unknown } | null = null

  try {
    data = event.data ? event.data.json() : null
  } catch {
    // A malformed payload still shows the default reminder.
  }

  const title = typeof data?.title === "string" ? data.title : "Weekilo"
  // The account's language isn't readable here, so the fallback follows the device's.
  const body =
    typeof data?.body === "string"
      ? data.body
      : DAILY_REMINDER_FALLBACK_BODY[
          resolveLanguage(null, self.navigator?.language)
        ]

  const homeTag =
    data?.type === "water"
      ? WATER_TAG
      : data?.type === "weekly"
        ? WEEKLY_TAG
        : null
  const options = {
    badge: "/icons/icon-192.png",
    body,
    icon: "/icons/icon-192.png",
  }

  // A fixed tag per type makes a new notification replace the previous one of its own type only.
  event.waitUntil(
    homeTag
      ? self.registration.showNotification(title, {
          ...options,
          data: { path: "/" },
          tag: homeTag,
        })
      : Promise.all([
          self.registration.showNotification(title, {
            ...options,
            tag: REMINDER_TAG,
          }),
          setPendingBadge(),
        ]),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  event.waitUntil(openApp(event.notification.data?.path ?? "/entry"))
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
async function openApp(path: string) {
  const windows = await self.clients.matchAll({
    includeUncontrolled: true,
    type: "window",
  })

  for (const client of windows) {
    try {
      await (client as WindowClient).navigate(path)
      await (client as WindowClient).focus()

      return
    } catch {
      // An uncontrolled window can't be navigated; try the next one, then open a new window.
    }
  }

  await self.clients.openWindow(path)
}
